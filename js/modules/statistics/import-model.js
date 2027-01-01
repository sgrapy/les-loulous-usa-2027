import {DAYS} from '../preparation/model.js?v=0.8.30';
import {metrics,validateTrack} from '../gps/model.js?v=0.8.30';
import {FIELDS,parseValues,can} from './daily-model.js?v=0.8.30';
export const SOURCE_LABELS={manual:'Saisie manuelle',json:'Import JSON',csv:'Import CSV',watch:'Montre (fichier)',gpx:'GPX importé',gps:'Brouillon GPS',odometer:'Compteur kilométrique'};
export const sourceLabel=s=>SOURCE_LABELS[s]||SOURCE_LABELS.manual;
const limit=2000000;
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
function checkDate(d){if(!DAYS.includes(d))throw Error('Date hors voyage : '+String(d))}
function checkSource(s,c){if(s==='watch'&&c!=='personal')throw Error('Le format montre ne contient que des relevés personnels.')}
export function normalizeImport(entries,source){
 if(!Array.isArray(entries)||!entries.length||entries.length>104)throw Error('1 à 104 lignes date/catégorie autorisées.');
 const seen=new Set();
 return entries.map(e=>{if(!plain(e)||Object.keys(e).some(k=>!['date','category','values'].includes(k))||!plain(e.values))throw Error('Ligne invalide.');
  checkDate(e.date);checkSource(source,e.category);const key=e.date+'|'+e.category;if(seen.has(key))throw Error('Doublon date/catégorie : '+key);seen.add(key);
  const values=parseValues(e.category,e.values);
  return {date:e.date,category:e.category,values,sources:Object.fromEntries(Object.keys(values).map(k=>[k,source]))};
 });
}
export function parseJSON(text,source='json'){
 if(typeof text!=='string'||text.length>limit)throw Error('Fichier trop volumineux.');
 const v=JSON.parse(text.replace(/^\uFEFF/,''));if(!plain(v)||v.schema_version!==1||Object.keys(v).some(k=>!['schema_version','entries'].includes(k)))throw Error('Format JSON v1 attendu.');
 return normalizeImport(v.entries,source);
}
// CSV normalisé à 4 colonnes ; guillemets, points-virgules et BOM supportés.
export function parseCSV(text,source='csv'){
 if(typeof text!=='string'||text.length>limit)throw Error('Fichier trop volumineux.');
 text=text.replace(/^\uFEFF/,'').trim();const sep=text.split(/\r?\n/,1)[0].includes(';')?';':',';
 const lines=text.split(/\r?\n/).filter(x=>x.trim());if(lines.length>2001)throw Error('2 000 valeurs maximum.');
 const split=line=>{const parts=[];let s='',quoted=false,closed=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){s+='"';i++;}else if(quoted){quoted=false;closed=true;}else if(!s&&!closed){quoted=true;}else throw Error('Guillemets CSV invalides.');}else if(c===sep&&!quoted){parts.push(s.trim());s='';closed=false;}else{if(closed)throw Error('CSV invalide après guillemet.');s+=c;}}if(quoted)throw Error('Guillemets CSV invalides.');parts.push(s.trim());return parts;};
 if(split(lines.shift()||'').join(',')!=='date,category,metric,value')throw Error('En-tête attendu : date,category,metric,value.');
 const groups=new Map();
 for(const line of lines){const row=split(line);if(row.length!==4)throw Error('4 colonnes attendues.');const [date,category,metric,value]=row;const key=date+'|'+category;if(!groups.has(key))groups.set(key,{date,category,values:Object.create(null)});const o=groups.get(key).values;if(Object.hasOwn(o,metric))throw Error('Doublon : '+key+' / '+metric);if(!value)throw Error('Valeur vide : omets la ligne.');o[metric]=value;}
 return normalizeImport([...groups.values()],source);
}
const modes={car:['general','car_km','drive_min'],air:['general','air_km','flight_min'],train:['general','train_km','train_min'],transit:['general','transit_km','transit_min'],ferry:['general','ferry_km','ferry_min'],walk:['personal','walk_km','walk_min']};
export function trackCandidate(track,date,source){
 validateTrack(track);checkDate(date);if(!['gps','gpx'].includes(source)||!modes[track.mode])throw Error('Transport invalide.');
 if(!track.segments.some(seg=>seg.length>=2))throw Error('Au moins deux points dans un segment sont nécessaires.');
 const m=metrics(track),[category,dk,tk]=modes[track.mode],values={[dk]:Math.round(m.meters/10)/100};
 if(m.seconds!==null)values[tk]=Math.round(m.seconds/60);
 return {date,category,values:parseValues(category,values),sources:Object.fromEntries(Object.keys(values).map(k=>[k,source]))};
}
export function odometerCandidates(rows){
 return rows.filter(r=>r.category==='vehicle'&&r.validated&&!r.deleted&&Number.isFinite(r.values.odometer_start_km)&&Number.isFinite(r.values.odometer_end_km)&&r.values.odometer_end_km>=r.values.odometer_start_km).map(r=>({date:r.day,category:'general',values:{car_km:Math.round((r.values.odometer_end_km-r.values.odometer_start_km)*100)/100},sources:{car_km:'odometer'}})).filter(r=>r.values.car_km<=30000);
}
export function preview(entries,rows,access){
 return entries.map(e=>{const old=rows.find(r=>r.day===e.date&&r.category===e.category);const exists=!!old&&!old.deleted;
  const permitted=can(access,e.category,'read')&&can(access,e.category,exists?'update':'create')&&Object.values(e.sources).every(s=>!['gpx','gps','odometer'].includes(s)||can(access,s==='odometer'?'vehicle':'gps','read'));
  const fields=Object.entries(e.values).map(([key,value])=>{const previous=exists?old.values[key]:undefined;return {key,value,source:e.sources[key],previous,oldSource:old?.sources?.[key]||'manual',status:previous===undefined?'new':previous===value?'same':'conflict'}});
  return {...e,old,permitted,fields};
 });
}
export function merged(entry,selected){
 const exists=entry.old&&!entry.old.deleted,values=exists?{...entry.old.values}:{},sources=Object.fromEntries(Object.keys(values).map(k=>[k,entry.old.sources?.[k]||'manual']));
 let changed=0;for(const f of entry.fields){if(!selected.has(f.key)||f.status==='same')continue;values[f.key]=f.value;sources[f.key]=f.source;changed++;}
 if(!changed)return null;
 return {p_day:entry.date,p_category:entry.category,p_values:parseValues(entry.category,values),p_sources:sources,p_validated:false,p_revision:entry.old?.revision||0,p_action:'save'};
}
export function manualSources(values,row){return Object.fromEntries(Object.entries(values).map(([k,v])=>[k,row&&!row.deleted&&row.values[k]===v?row.sources?.[k]||'manual':'manual']));}
