import {ALL_CATEGORIES,POI_DEFAULTS,POI_LIMITS,VISIT_STATUSES,MARKER_SYMBOLS,MARKER_COLORS,isDate} from './poi.js?v=0.6.12';
export const DAYS=Array.from({length:26},(_,i)=>'2027-07-'+String(i+6).padStart(2,'0'));
export const CATEGORIES=ALL_CATEGORIES;
export const PRIORITIES={incontournable:'Incontournable',souhaite:'Souhaité',optionnel:'Optionnel'};
export const STATUSES={a_confirmer:'À confirmer',prevu:'Prévu',fait:'Fait',annule:'Annulé'};
export const emptyPlan=()=>({schema_version:1,places:[],stages:[],events:[]});
export const newId=()=>crypto.randomUUID();
const templates={
 places:{id:'',name:'',city:'',state:'',category:'visite',priority:'souhaite',address:'',latitude:null,longitude:null,url:'',notes:'',...POI_DEFAULTS},
 stages:{id:'',name:'',city:'',state:'',start_date:DAYS[0],end_date:DAYS[0],notes:''},
 events:{id:'',date:DAYS[0],start:'',end:'',title:'',category:'visite',status:'a_confirmer',place_id:'',stage_id:'',notes:''}
};
export const defaults=kind=>({...templates[kind]});
const max={notes:1200,url:500,address:250,...POI_LIMITS};
function error(message){throw new Error(message);}
export function normalizeRecord(kind,raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))error('Une fiche doit être un objet.');
 const t=templates[kind];
 const unknown=Object.keys(raw).filter(k=>!Object.hasOwn(t,k));
 if(unknown.length)error('Champs inconnus dans '+kind+' : '+unknown.join(', '));
 const r={...t,...raw};
 for(const k of Object.keys(t)){
  if(k==='latitude'||k==='longitude'){
   if(r[k]!==null && (typeof r[k]!=='number'||!Number.isFinite(r[k])))error('Coordonnées invalides.');
  }else if(typeof r[k]!=='string'||r[k].length>(max[k]||120))error('Champ incorrect ou trop long : '+k);
  else r[k]=r[k].trim();
 }
 if(!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(r.id))error('Identifiant manquant ou invalide : '+r.id);
 if(!(r.name||r.title))error('Nom ou titre obligatoire.');
 if(kind==='places'){
  if(!Object.hasOwn(CATEGORIES,r.category)||!Object.hasOwn(PRIORITIES,r.priority))error('Catégorie ou priorité inconnue.');
  if((r.latitude===null)!==(r.longitude===null)||r.latitude!==null&&(Math.abs(r.latitude)>90||Math.abs(r.longitude)>180))error('Latitude et longitude doivent être valides et renseignées ensemble.');
  for(const key of ['url','reservation_url'])if(r[key]){try{const u=new URL(r[key]);if(u.protocol!=='https:'||u.username||u.password||/\s/.test(r[key]))throw 0;}catch{error('Lien HTTPS valide requis.');}}
  if(!Object.hasOwn(VISIT_STATUSES,r.visit_status)||!['oui','non'].includes(r.favorite)||!Object.hasOwn(MARKER_SYMBOLS,r.marker_symbol)||!Object.hasOwn(MARKER_COLORS,r.marker_color))error('Statut, favori ou marqueur invalide.');
  if(r.verified_at&&!isDate(r.verified_at))error('Date de vérification invalide.');
 }else if(kind==='stages'){
  if(!DAYS.includes(r.start_date)||!DAYS.includes(r.end_date)||r.start_date>r.end_date)error('Dates d’étape invalides (6–31 juillet 2027).');
 }else{
  if(!DAYS.includes(r.date)||!Object.hasOwn(CATEGORIES,r.category)||!Object.hasOwn(STATUSES,r.status))error('Date, catégorie ou statut invalide.');
  const time=/^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  if(r.start&&!time.test(r.start)||r.end&&(!time.test(r.end)||!r.start||r.end<=r.start))error('Horaires invalides : la fin doit être après le début, le même jour.');
 }
 return r;
}
export function normalizePlan(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||raw.schema_version!==1||Object.keys(raw).some(k=>!['schema_version','places','stages','events'].includes(k)))error('Format JSON v1 attendu.');
 const out=emptyPlan();
 for(const kind of ['places','stages','events']){
  const rows=raw[kind]??[];
  if(!Array.isArray(rows)||rows.length>({places:300,stages:60,events:400}[kind]))error('Nombre de fiches invalide : '+kind);
  const ids=new Set();
  for(const row of rows){const r=normalizeRecord(kind,row);if(ids.has(r.id))error('Identifiant dupliqué : '+r.id);ids.add(r.id);out[kind].push(r);}
 }
 const places=new Map(out.places.map(x=>[x.id,x])),stages=new Map(out.stages.map(x=>[x.id,x]));
 for(const e of out.events){
  if(e.place_id&&!places.has(e.place_id))error('Lieu introuvable : '+e.place_id);
  if(e.stage_id){const s=stages.get(e.stage_id);if(!s||e.date<s.start_date||e.date>s.end_date)error('Étape introuvable ou date hors étape : '+e.stage_id);}
 }
 if(new TextEncoder().encode(JSON.stringify(out)).length>320000)error('Carnet trop volumineux (limite 320 Ko).');
 return out;
}
export function mergePlan(current,incoming){
 if(!incoming||incoming.schema_version!==1||Object.keys(incoming).some(k=>!['schema_version','places','stages','events'].includes(k)))error('Format JSON v1 attendu.');
 const result=normalizePlan(current),counts={places:0,stages:0,events:0,skipped:0};
 for(const kind of ['places','stages','events']){
  if(incoming[kind]===undefined)continue;
  if(!Array.isArray(incoming[kind])||incoming[kind].length>400)error('Liste d’import invalide : '+kind);
  const map=new Map(result[kind].map(r=>[r.id,r]));
  const seen=new Set();
  for(const raw of incoming[kind]){
   const r=normalizeRecord(kind,raw);
   if(seen.has(r.id))error('Doublon dans le fichier : '+r.id);
   seen.add(r.id);
   if(map.has(r.id)){
    if(JSON.stringify(map.get(r.id))!==JSON.stringify(r))error('Conflit : '+r.id+' existe déjà avec des valeurs différentes. Modifie son identifiant ou la fiche existante.');
    counts.skipped++;
   }else{result[kind].push(r);counts[kind]++;map.set(r.id,r);}
  }
 }
 return {document:normalizePlan(result),counts};
}
export function dayItems(plan,date){return plan.events.filter(e=>e.date===date).sort((a,b)=>(a.start||'99:99').localeCompare(b.start||'99:99')||a.title.localeCompare(b.title));}
export function dateLabel(date,options={weekday:'long',day:'numeric',month:'long'}){return new Date(date+'T12:00:00Z').toLocaleDateString('fr-FR',{...options,timeZone:'UTC'});}
export function dateNow(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
export function duration(e){if(!e.start||!e.end)return null;const m=t=>Number(t.slice(0,2))*60+Number(t.slice(3));return m(e.end)-m(e.start);}
export function overlaps(events){const timed=events.filter(e=>e.start&&e.end&&e.status!=='annule');return new Set(timed.flatMap((e,i)=>timed.slice(i+1).filter(f=>e.start<f.end&&f.start<e.end).flatMap(f=>[e.id,f.id])));}
