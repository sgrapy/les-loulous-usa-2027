// Format d'échange v1 indépendant du schéma SQL. Compilation en fiches privées existantes.
import {DAYS,CATEGORIES,STATUSES,normalizeRecord,normalizePlan,overlaps} from './model.js?v=0.6.12';
import {normalizedSearch} from './poi.js?v=0.6.12';
import {GUIDE} from '../cartography/guide.js?v=0.6.12';
export const DAILY_FORMAT='loulous-day-v1';
export const isDayMeta=e=>e.id.startsWith('daymeta-');
export const isDayTask=e=>e.id.startsWith('daytask-');
export const isProgramEvent=e=>!isDayMeta(e)&&!isDayTask(e);
const metaFields={
 summary:'Présentation',objectives:'Objectifs',departure:'Départ',arrival:'Arrivée',lodging:'Hébergement',flight:'Vol et aéroport',vehicle:'Véhicule',budget:'Budget estimé',tips:'Conseils et anecdotes',alternatives:'Solutions alternatives',documents:'Billets et documents',equipment:'Équipement',sources:'Sources et vérifications'
};
const structured={
 departure:{place:'Lieu',time:'Heure locale prévue',notes:'Notes'},
 arrival:{place:'Lieu',time:'Heure locale estimée',notes:'Notes'},
 lodging:{name:'Nom',address:'Adresse',check_in:'Check-in',check_out:'Check-out',reservation:'Référence privée',notes:'Notes'},
 flight:{flight_number:'Vol',from:'Départ',to:'Arrivée',departure:'Heure locale de départ',arrival:'Heure locale d’arrivée',reservation:'Référence privée',notes:'Notes'},
 vehicle:{pickup:'Récupération',return:'Restitution',parking:'Parking',notes:'Notes'}
};
function fail(s){throw new Error(s)}
const object=(o,keys,label)=>{if(!o||typeof o!=='object'||Array.isArray(o))fail(label+' : objet attendu.');const bad=Object.keys(o).filter(k=>!keys.includes(k));if(bad.length)fail(label+' : champ inconnu '+bad.join(', ')+'.');};
const str=(v,label,max=1200)=>{if(typeof v!=='string'||v.length>max)fail(label+' : texte attendu, '+max+' caractères maximum.');return v.trim()};
const opt=(v,label,max=1200)=>v===undefined?'':str(v,label,max);
const arr=(v,label,max=100)=>{if(v===undefined)return [];if(!Array.isArray(v)||v.length>max)fail(label+' : liste de '+max+' éléments maximum.');return v;};
const token=(v,label)=>{if(typeof v!=='string'||! /^[a-z0-9][a-z0-9_-]{0,39}$/.test(v))fail(label+' : identifiant stable de 1 à 40 caractères (a-z, 0-9, _ ou -).');return v};
function identity(a,b){return normalizedSearch(a.name)===normalizedSearch(b.name)&&normalizedSearch(a.city)===normalizedSearch(b.city)&&normalizedSearch(a.state)===normalizedSearch(b.state)}
function metaText(key,value){
 if(typeof value==='string')return str(value,key);
 if(!structured[key])fail(key+' : texte attendu.');
 object(value,Object.keys(structured[key]),key);
 return Object.entries(structured[key]).filter(([k])=>value[k]!==undefined).map(([k,label])=>{const s=str(value[k],key+'.'+k);return s?label+' : '+s:''}).filter(Boolean).join('\n');
}
export function readDaily(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>320000)fail('Fiche trop volumineuse (320 Ko maximum).');
 try{return JSON.parse(text.replace(/^\uFEFF/,''))}catch{fail('JSON invalide : vérifie les guillemets, virgules et accolades.')}
}
export function previewDaily(current,raw){
 object(raw,['format','days'],'Fichier');if(raw.format!==DAILY_FORMAT)fail('Format attendu : '+DAILY_FORMAT);
 const days=arr(raw.days,'days',26);if(!days.length)fail('Ajoute au moins une journée.');
 const doc=normalizePlan(current),changes=[],warnings=[],dates=new Set(),aliases=new Map();
 const push=(kind,row,date)=>{
  const prior=doc[kind].find(x=>x.id===row.id);
  if(prior){const same=JSON.stringify(prior)===JSON.stringify(row);changes.push({kind,date,id:row.id,title:row.name||row.title,state:same?'identical':'preserved'});return prior;}
  doc[kind].push(row);changes.push({kind,date,id:row.id,title:row.name||row.title,state:'added'});return row;
 };
 const placesById=id=>doc.places.find(p=>p.id===id);
 function addPlace(row,date){
  if(aliases.has(row.id)){const p=placesById(aliases.get(row.id));if(!identity(p,row))fail('Identifiant de lieu réutilisé pour un autre lieu : '+row.id);return p;}
  const prior=placesById(row.id);
  if(prior&&!identity(prior,row))fail('Identifiant déjà attribué à un autre lieu : '+row.id);
  const match=prior||doc.places.find(p=>identity(p,row));
  if(match){
   aliases.set(row.id,match.id);
   if(prior)push('places',row,date);
   else changes.push({kind:'places',date,id:match.id,title:row.name,state:'preserved'});
   return match;
  }
  aliases.set(row.id,row.id);return push('places',row,date);
 }
 // Premier passage : toutes les dates, les lieux, les étapes, puis liens et activités.
 const prepared=[];
 for(const d of days){
  object(d,['date','title','city','state','stage_id','places','activities','tasks',...Object.keys(metaFields)],'Journée');
  if(!DAYS.includes(d.date))fail('Date hors voyage : '+d.date);
  if(dates.has(d.date))fail('Journée répétée : '+d.date);dates.add(d.date);
  const title=str(d.title,'Titre',120);if(!title)fail('Titre obligatoire : '+d.date);
  const city=opt(d.city,'Ville',120),state=opt(d.state,'État',120);
  let stageId=opt(d.stage_id,'stage_id',64);
  if(stageId){const s=doc.stages.find(s=>s.id===stageId);if(!s||s.start_date>d.date||s.end_date<d.date)fail('Étape absente ou hors date : '+stageId);}
  else if(city){
   const candidates=doc.stages.filter(s=>s.start_date<=d.date&&s.end_date>=d.date&&normalizedSearch(s.city)===normalizedSearch(city)&&(!state||!s.state||normalizedSearch(s.state)===normalizedSearch(state)));
   if(candidates.length>1)fail('Plusieurs étapes correspondent à '+city+' le '+d.date+' : précise stage_id.');
   if(candidates.length)stageId=candidates[0].id;
   else {stageId='daystage-'+d.date;const s=normalizeRecord('stages',{id:stageId,name:city,city,state,start_date:d.date,end_date:d.date});if(doc.stages.some(x=>x.id===s.id&&JSON.stringify(x)!==JSON.stringify(s)))fail('Étape journalière déjà présente mais différente : '+d.date);push('stages',s,d.date);}
  }
  for(const p of arr(d.places,'places',100)){
   const row=normalizeRecord('places',{city,state,...p});addPlace(row,d.date);
  }
  prepared.push({d,title,stageId});
 }
 for(const {d,title,stageId} of prepared){
  const date=d.date;
  function event(meta){return normalizeRecord('events',{date,stage_id:stageId,...meta})}
  const heading=event({id:'daymeta-'+date+'-title',title,category:'autre',status:'prevu'});
  push('events',heading,date);
  for(const [k,label] of Object.entries(metaFields))if(d[k]!==undefined){const notes=metaText(k,d[k]);if(notes)push('events',event({id:'daymeta-'+date+'-'+k,title:label,category:k==='lodging'?'hebergement':k==='flight'?'aeroport':'autre',status:'a_confirmer',notes}),date);}
  const seen=new Set();
  for(const a of arr(d.activities,'activities',100)){
   object(a,['id','title','start','end','category','status','place_id','notes'],'Activité');
   const id=token(a.id,'Activité.id');if(seen.has(id))fail('Activité répétée : '+date+' '+id);seen.add(id);
   let placeId=opt(a.place_id,'place_id',64),p;
   if(placeId){
    p=placesById(aliases.get(placeId)||placeId);
    if(!p){const g=GUIDE.find(x=>x.id===placeId);if(g)p=addPlace(g,date);}
    if(!p)fail('Lieu introuvable : '+placeId+' ('+date+')');placeId=p.id;
   }
   const row=event({id:'dayact-'+date+'-'+id,title:str(a.title,'Titre activité',120),start:opt(a.start,'Début',5),end:opt(a.end,'Fin',5),category:a.category??p?.category??'visite',status:a.status??'a_confirmer',place_id:placeId,notes:opt(a.notes,'Notes')});
   // Détecter une ancienne activité saisie manuellement avec mêmes titre et horaire.
   const duplicate=doc.events.find(e=>e.id!==row.id&&isProgramEvent(e)&&e.date===date&&normalizedSearch(e.title)===normalizedSearch(row.title)&&e.start===row.start&&e.end===row.end);
   if(duplicate){changes.push({kind:'events',date,id:duplicate.id,title:row.title,state:'preserved'});continue;}
   push('events',row,date);
  }
  const taskIds=new Set();
  for(const t of arr(d.tasks,'tasks',100)){
   object(t,['id','title','notes','done'],'Tâche');
   const id=token(t.id,'Tâche.id');if(taskIds.has(id))fail('Tâche répétée : '+date+' '+id);taskIds.add(id);
   if(t.done!==undefined&&typeof t.done!=='boolean')fail('Tâche.done : booléen attendu.');
   push('events',event({id:'daytask-'+date+'-'+id,title:str(t.title,'Titre tâche',120),category:'pratique',status:t.done?'fait':'a_confirmer',notes:opt(t.notes,'Notes tâche')}),date);
  }
  const conflicts=overlaps(doc.events.filter(e=>e.date===date&&isProgramEvent(e)));
  if(conflicts.size)warnings.push(date+' : '+conflicts.size+' activités se chevauchent ; vérifie les horaires.');
 }
 const validated=normalizePlan(doc);
 return {document:validated,changes,warnings,dates:[...dates].sort(),counts:{added:changes.filter(c=>c.state==='added').length,preserved:changes.filter(c=>c.state==='preserved').length,identical:changes.filter(c=>c.state==='identical').length}};
}
export function dailyTemplate(date='2027-07-07'){
 return {format:DAILY_FORMAT,days:[{date,title:'Titre de la journée à compléter',city:'Seattle',state:'WA',summary:'',objectives:'',departure:{place:'',time:'',notes:''},arrival:{place:'',time:'',notes:''},lodging:{name:'',address:'',check_in:'',check_out:'',reservation:'',notes:''},flight:{flight_number:'',from:'',to:'',departure:'',arrival:'',reservation:'',notes:''},vehicle:{pickup:'',return:'',parking:'',notes:''},budget:'',tips:'',alternatives:'',documents:'',equipment:'',sources:'',places:[],activities:[],tasks:[]}]};
}
