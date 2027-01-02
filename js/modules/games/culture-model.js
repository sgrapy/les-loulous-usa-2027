export const UNIVERSES={gta:'Californie · GTA V',twilight:'Twilight',hollywood:'Hollywood',cinema:'Cinéma américain'};
export const RELATIONS={filming:'Tournage documenté',setting:'Lieu de fiction',heritage:'Patrimoine culturel',resemblance:'Ressemblance non confirmée'};
export const ICONS={gta:'🌴',twilight:'🌲',hollywood:'⭐',cinema:'🎬'};
export const https=v=>{try{return typeof v==='string'&&new URL(v).protocol==='https:'}catch{return false}};
export function normalizeCulture(d){
 if(!d||![d.catalog,d.history,d.family,d.media].every(Array.isArray)||![d.xp,d.family_xp].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('GAME_INVALID');
 const ids=new Set();
 for(const c of d.catalog){
  if(![c.code,c.title,c.city,c.state,c.work,c.description,c.photo_tip,c.access_note].every(x=>typeof x==='string')||ids.has(c.code)||!Object.hasOwn(UNIVERSES,c.universe)||!Object.hasOwn(RELATIONS,c.relation)||!https(c.source)||(c.source2!==null&&!https(c.source2)))throw Error('GAME_INVALID');
  if(!(c.latitude===null&&c.longitude===null&&c.radius===null)&&!(Number.isFinite(c.latitude)&&Math.abs(c.latitude)<=90&&Number.isFinite(c.longitude)&&Math.abs(c.longitude)<=180&&Number.isInteger(c.radius)&&c.radius>=100&&c.radius<=2000))throw Error('GAME_INVALID');
  ids.add(c.code);
 }
 if(d.family.some(x=>typeof x!=='string')||d.history.some(x=>typeof x.place!=='string'||typeof x.note!=='string'||!['gps','manual'].includes(x.method))||d.media.some(m=>typeof m.id!=='string'||!Number.isFinite(m.bytes)))throw Error('GAME_INVALID');
 return d;
}
export function discovered(d,c,scope){return scope==='family'?d.family.includes(c.code):d.history.some(x=>x.place===c.code)}
export function filterCulture(d,{query='',universe='',relation='',city='',state='',scope='individual'}={}){
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 return d.catalog.filter(c=>(!universe||c.universe===universe)&&(!relation||c.relation===relation)&&(!city||c.city===city)&&(!state||(state==='done')===discovered(d,c,scope))&&norm([c.title,c.city,c.state,c.work,c.description].join(' ')).includes(norm(query)));
}
