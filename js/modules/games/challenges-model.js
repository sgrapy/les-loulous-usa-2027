export const DIFFICULTIES=['facile','moyen','difficile','légendaire'];
export const KINDS={photo:'Photo',video:'Vidéo',audio:'Audio'};
export function normalizeChallenges(data){
 if(!data||!Array.isArray(data.catalog)||!Array.isArray(data.history)||!Array.isArray(data.media)||typeof data.media_allowed!=='boolean'||![data.xp,data.family_xp].every(x=>Number.isSafeInteger(x)&&x>=0))throw Error('GAME_INVALID');
 const ids=new Set();
 for(const c of data.catalog){
  if(typeof c.code!=='string'||ids.has(c.code)||![c.title,c.category,c.destination,c.goal,c.hint].every(x=>typeof x==='string')||!DIFFICULTIES.includes(c.difficulty)||!Object.hasOwn(KINDS,c.kind)||!Number.isInteger(c.points)||c.points<1||c.points>1000||!Number.isInteger(c.minimum)||c.minimum<1||c.minimum>5)throw Error('GAME_INVALID');
  ids.add(c.code);
 }
 if(data.history.some(h=>!ids.has(h.challenge)||!['individual','family'].includes(h.scope)||typeof h.own!=='boolean'||!Array.isArray(h.proofs))||data.media.some(m=>typeof m.id!=='string'||!Object.hasOwn(KINDS,m.kind)))throw Error('GAME_INVALID');
 return data;
}
export function completion(data,code,scope){return data.history.find(h=>h.challenge===code&&h.scope===scope&&(scope==='family'||h.own))}
export function filtered(data,{scope='individual',query='',category='',destination='',difficulty='',kind='',state=''}={}){
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 return data.catalog.filter(c=>(!category||c.category===category)&&(!destination||c.destination===destination)&&(!difficulty||c.difficulty===difficulty)&&(!kind||c.kind===kind)&&(!state||(state==='done')===!!completion(data,c.code,scope))&&norm([c.title,c.goal,c.category,c.destination].join(' ')).includes(norm(query)));
}
export function compatible(data,challenge,media){const available=new Set(data.media.filter(m=>m.kind===challenge.kind).map(m=>m.id));return Array.isArray(media)&&media.length>=challenge.minimum&&media.length<=5&&new Set(media).size===media.length&&media.every(id=>available.has(id))}
export function suggestions(data,challenge,scope,media){return data.catalog.filter(c=>c.code!==challenge.code&&c.kind===challenge.kind&&!completion(data,c.code,scope)&&compatible(data,c,media))}
