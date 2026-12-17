import {PUBLIC_ROUTE} from '../../components/public-route.js?v=0.6.12';
export const CITIES=[...new Set(PUBLIC_ROUTE.map(r=>r[0]))];
export const STATUSES={visited:'Étape réalisée',current:'Ville actuelle annoncée',next:'Prochaine destination annoncée'};
export const AUDIENCES={public:'Public (sans compte)',members:'Membres connectés',travelers:'Voyageurs uniquement',selected:'Membres sélectionnés',personal:'Personnel · non publié'};
export const GEO_ACTIONS={save:'Enregistrement / publication',remove:'Retrait',pause:'Mise en pause',resume:'Reprise'};
export function normalizeProjection(raw){
 if(!raw||typeof raw.paused!=='boolean'||!Array.isArray(raw.entries)||raw.entries.length>42||Object.keys(raw).some(k=>!['paused','entries'].includes(k)))throw Error('Projection géographique non valide.');
 if(raw.paused&&raw.entries.length)throw Error('Projection en pause non valide.');
 const seen=new Set(),entries=[];
 for(const x of raw.entries){
  if(!x||Object.keys(x).length!==2||!CITIES.includes(x.city)||!Object.hasOwn(STATUSES,x.status))throw Error('Repère géographique non autorisé.');
  const key=x.city+':'+x.status;if(!seen.has(key)){seen.add(key);entries.push({city:x.city,status:x.status});}
 }
 return {paused:raw.paused,entries};
}
export function normalizePost({city,status,audience,recipients}){
 if(!CITIES.includes(city)||!Object.hasOwn(STATUSES,status)||!Object.hasOwn(AUDIENCES,audience))throw Error('Ville, statut ou visibilité non valide.');
 if(!Array.isArray(recipients)||recipients.length>50||new Set(recipients).size!==recipients.length||recipients.some(id=>typeof id!=='string'||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(id)))throw Error('Destinataires non valides.');
 if(audience==='selected'&&!recipients.length||audience!=='selected'&&recipients.length)throw Error('Choisis les membres autorisés ou change la visibilité.');
 return {city,status,audience,recipients:[...recipients]};
}
export function sharedRecords(projection){
 const groups=new Map();
 for(const x of normalizeProjection(projection).entries){if(!groups.has(x.city))groups.set(x.city,[]);groups.get(x.city).push(x.status);}
 return [...groups].map(([city,statuses])=>{const [name,state,longitude,latitude]=PUBLIC_ROUTE.find(x=>x[0]===city);return {id:'shared-'+city,kind:'shared',name,city,state,longitude,latitude,approximate:true,events:[],statuses};});
}
export function geoError(e){return e?.code==='GEO_CONFLICT'?'Une modification concurrente existe : actualise avant de réessayer.':e?.status===404?'Migration SQL v0.6.10 manquante.':e?.status===401||e?.status===403?'Accès refusé ou session expirée.':e?.code==='GEO_INVALID'?'Valeurs ou destinataires non valides.':e?.status?'Opération non confirmée (HTTP '+e.status+'). Actualise avant une nouvelle tentative.':e?.message||'Service indisponible.';}
