export const CATEGORIES={general:'Statistiques générales',family:'Statistiques familiales',personal:'Activité personnelle',gps:'GPS personnel',vehicle:'Gestion du véhicule',fuel:'Carburant (non financier)',parking:'Parkings et péages (non financiers)',finance:'Finances (carburant, parkings, péages)',receipts:'Justificatifs financiers',records:'Records et classements',reports:'Bilans journaliers',duration:'Distances et durées avancées'};
export const RIGHTS={read:'Consulter',create:'Ajouter',update:'Modifier',delete:'Supprimer',export:'Exporter / copie locale'};
export const FIELDS={
 general:[['car_km','Voiture (km)',30000],['air_km','Avion (km)',30000],['train_km','Train (km)',30000],['transit_km','Transports en commun (km)',30000],['ferry_km','Bateau (km)',30000],['drive_min','Conduite (min)',1440,1],['flight_min','Vol (min)',1440,1],['train_min','Train (min)',1440,1],['transit_min','Transports (min)',1440,1],['ferry_min','Bateau (min)',1440,1],['visit_min','Visites (min)',1440,1],['break_min','Pauses (min)',1440,1]],
 personal:[['steps','Pas',200000,1],['walk_km','Marche (km)',300],['walk_min','Marche (min)',1440,1],['altitude_max_m','Altitude maximale (m)',9000,1,-500],['elevation_gain_m','Dénivelé positif (m)',20000,1],['visits','Visites',10000,1],['photos','Photos',10000,1],['videos','Vidéos',10000,1],['posts','Publications',10000,1],['discoveries','Lieux découverts',10000,1],['favorites','Coups de cœur',10000,1],['challenges','Défis réussis',10000,1],['plates','Plaques découvertes',10000,1]],
 vehicle:[['odometer_start_km','Compteur départ (km)',2000000],['odometer_end_km','Compteur arrivée (km)',2000000]],
 finance:[['fuel_usd','Carburant (USD)',100000],['parking_usd','Parkings (USD)',100000],['tolls_usd','Péages (USD)',100000]]
};
export function parseValues(category,raw){
 if(!Object.hasOwn(FIELDS,category)||!raw||Object.keys(raw).some(k=>!FIELDS[category].some(x=>x[0]===k)))throw Error('Champ inconnu.');
 const values={};
 for(const [key,label,max,step,min=0] of FIELDS[category]){
  const val=raw[key];if(val===undefined||val===null||String(val).trim()==='')continue;
  const str=String(val).trim().replace(',','.');
  if(!/^-?\d+(?:\.\d{1,2})?$/.test(str))throw Error(label+' : nombre attendu.');
  const n=Number(str);if(!Number.isFinite(n)||n<min||n>max||step&&!Number.isInteger(n))throw Error(label+' : valeur invalide.');
  values[key]=n;
 }
 if(category==='vehicle'&&values.odometer_end_km!==undefined&&values.odometer_start_km!==undefined&&values.odometer_end_km<values.odometer_start_km)throw Error('Le compteur d’arrivée doit être supérieur ou égal au départ.');
 if(!Object.keys(values).length)throw Error('Renseigne au moins une valeur. Une valeur inconnue doit rester vide.');
 return values;
}
export function normalizeAccess(raw){if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Droits indisponibles.');const result={};for(const c of Object.keys(CATEGORIES)){const r=raw[c];if(!Array.isArray(r)||r.some(x=>!Object.hasOwn(RIGHTS,x)))throw Error('Droits indisponibles.');result[c]=r;}return result;}
export const can=(access,category,right)=>access?.[category]?.includes(right)===true;
export const sourceError=e=>e?.status===403||e?.status===401?'Accès refusé ou session expirée.':e?.message?.includes('STATS_CONFLICT')||e?.code==='STATS_CONFLICT'?'Conflit : une modification plus récente existe. Actualise avant de réessayer.':e?.status===404?'Migration SQL v0.7.5 manquante.':'Action non validée. Vérifie les droits, la connexion et les données, puis actualise.';
export function manualDistances(rows,dates,mode='all'){
 const keys={car:'car_km',air:'air_km',train:'train_km',transit:'transit_km',ferry:'ferry_km'};
 const wanted=mode==='all'?Object.values(keys):keys[mode]?[keys[mode]]:[];
 const byDay=new Map();
 for(const r of rows){if(r.category!=='general'||!r.validated||r.deleted||!dates.includes(r.day))continue;const values=wanted.map(k=>r.values[k]).filter(n=>Number.isFinite(n)&&n>=0);if(values.length)byDay.set(r.day,1000*values.reduce((a,b)=>a+b,0));}
 return {byDay,days:byDay.size,total:byDay.size?[...byDay.values()].reduce((a,b)=>a+b,0):null};
}
export function manualDurations(rows,dates,mode='all'){
 const keys={car:'drive_min',air:'flight_min',train:'train_min',transit:'transit_min',ferry:'ferry_min'};
 const wanted=mode==='all'?Object.values(keys):keys[mode]?[keys[mode]]:[];
 const byDay=new Map();
 for(const r of rows){if(r.category!=='general'||!r.validated||r.deleted||!dates.includes(r.day))continue;const values=wanted.map(k=>r.values[k]).filter(n=>Number.isFinite(n)&&n>=0);if(values.length)byDay.set(r.day,60*values.reduce((a,b)=>a+b,0));}
 return {byDay,days:byDay.size,total:byDay.size?[...byDay.values()].reduce((a,b)=>a+b,0):null};
}
