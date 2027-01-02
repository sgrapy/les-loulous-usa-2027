export const GAMES_OFFLINE={plates:'Plaques',bingo:'Bingos',photo:'Défis photo / vidéo',quests:'Chasses aux trésors',culture:'Cinéma et culture',quiz:'Quiz'};
export const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const DAY=86400000;
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const text=(v,n)=>typeof v==='string'&&v.length<=n;
const arr=(v,n)=>Array.isArray(v)&&v.length<=n;
export function validatePack(p){
 if(!object(p)||!UUID.test(p.id)||!UUID.test(p.owner)||!['real','test'].includes(p.mode)||!['individual','family'].includes(p.scope)||!Number.isInteger(p.revision)||!text(p.destination,100)||!Number.isFinite(Date.parse(p.issued))||Math.abs(Date.parse(p.expires)-Date.parse(p.issued)-7*DAY)>3600000||!object(p.data)||!Object.keys(p.data).some(k=>Object.hasOwn(GAMES_OFFLINE,k))||Object.keys(p.data).some(k=>k!=='rewards'&&!Object.hasOwn(GAMES_OFFLINE,k)))throw Error('Pack invalide.');
 for(const [k,d] of Object.entries(p.data)){
  if(!object(d))throw Error('Pack invalide.');
  if(k==='quiz'){if(!arr(d.questions,10)||d.questions.some(q=>!text(q.code,64)||!text(q.prompt,2000)||!arr(q.options,4)||q.options.length!==4||q.options.some(a=>!text(a,500))||Object.hasOwn(q,'correct'))||new Set(d.questions.map(q=>q.code)).size!==d.questions.length)throw Error('Quiz invalide.');continue}
  if(k==='rewards'){if(!arr(d.rewards,300)||!arr(d.stamps,300)||!Number.isSafeInteger(d.xp))throw Error('Récompenses invalides.');continue}
  if(![d.xp,d.family_xp].every(x=>Number.isSafeInteger(x)))throw Error('XP invalides.');
  if(k==='bingo'){if(!arr(d.boards,200)||!arr(d.themes,300)||!arr(d.items,10000)||d.boards.some(b=>!UUID.test(b.id)||b.mode!==p.mode||!arr(b.cells,25)||b.cells.length!==25||!arr(b.marks,25)||b.marks.some(m=>!Number.isInteger(m.pos)||m.pos<1||m.pos>25)))throw Error('Bingo invalide.');continue}
  if(!arr(d.catalog,10000)||d.catalog.some(c=>!text(c.code,64)))throw Error('Catalogue invalide.');
  if(k==='plates'&&(!arr(d.mine,1000)||!arr(d.family,1000)))throw Error('Plaques invalides.');
  if(k==='photo'&&(!arr(d.media,300)||!arr(d.completed,10000)))throw Error('Défis invalides.');
  if(k==='culture'&&(!arr(d.mine,10000)||!arr(d.family,10000)))throw Error('Culture invalide.');
 }
 if(new TextEncoder().encode(JSON.stringify(p)).length>450000)throw Error('Pack trop volumineux.');return p;
}
export function makeDraft(pack){return {version:1,pack:validatePack(pack),pending:[],receipts:[],quizChoices:[]}}
export function operationKey(g,p){return g==='bingo'?g+':'+p.board+':'+p.pos:g==='quests'?g+':'+p.code+':'+p.pos:g==='quiz'?'quiz':g+':'+p.code}
export function checkPayload(pack,game,p){
 const d=pack.data[game];if(!Object.hasOwn(GAMES_OFFLINE,game)||!d||!object(p))throw Error('Jeu non téléchargé.');
 const c=d.catalog?.find(c=>c.code===p.code);
 if(['plates','bingo'].includes(game)&&!([p.latitude,p.longitude,p.accuracy].every(x=>x===null)||([p.latitude,p.longitude,p.accuracy].every(Number.isFinite)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180&&p.accuracy>=0&&p.accuracy<=100000)))throw Error('GPS invalide.');
 if(game==='plates'&&(!c||!text(p.note,100)||!text(p.variant,80)))throw Error('Plaque invalide.');
 if(game==='bingo'){const b=d.boards.find(b=>b.id===p.board);if(!b||!Number.isInteger(p.pos)||p.pos<1||p.pos>25||b.cells[p.pos-1]==='__free__'||b.marks.some(m=>m.pos===p.pos)||!text(p.note,250))throw Error('Case invalide.')}
 if(game==='culture'&&(!c||!text(p.note,1000)))throw Error('Lieu invalide.');
 if(game==='photo'&&(!c||!text(p.note,1000)||!Array.isArray(p.media)||p.media.length<c.minimum||p.media.length>5||new Set(p.media).size!==p.media.length||p.media.some(id=>!d.media.some(m=>m.id===id&&m.kind===c.kind))))throw Error('Sélectionne les justificatifs déjà importés.');
 if(game==='quests'){if(!c||c.paused||c.finished||c.current?.pos!==p.pos||!['answer','gps','manual'].includes(p.action)||!(p.action===c.current.kind||p.action==='manual'&&c.current.kind==='gps')||!text(p.answer,200))throw Error('Étape invalide.');if(p.action==='gps'){if(![p.latitude,p.longitude,p.accuracy].every(Number.isFinite)||Math.abs(p.latitude)>90||Math.abs(p.longitude)>180||p.accuracy<0||p.accuracy>1000)throw Error('GPS invalide.')}else if([p.latitude,p.longitude,p.accuracy].some(x=>x!==null))throw Error('GPS non attendu.')}
 if(game==='quiz'&&(!d.questions.length||!arr(p.choices,10)||p.choices.length!==d.questions.length||p.choices.some(x=>!Number.isInteger(x)||x< -1||x>3)))throw Error('Quiz incomplet.');
 return p;
}
export function validateDraft(d){
 if(!object(d)||d.version!==1||!arr(d.pending,250)||!arr(d.receipts,250)||d.pending.length+d.receipts.length>250||!arr(d.quizChoices,10)||d.quizChoices.some(x=>!Number.isInteger(x)||x< -1||x>3))throw Error('Coffre invalide.');
 validatePack(d.pack);const ids=new Set();
 for(const x of d.pending){if(!UUID.test(x.id)||ids.has(x.id)||!Number.isFinite(Date.parse(x.captured)))throw Error('File invalide.');ids.add(x.id);checkPayload(d.pack,x.game,x.payload);}
 for(const x of d.receipts){if(!UUID.test(x.id)||ids.has(x.id)||!Object.hasOwn(GAMES_OFFLINE,x.game)||!object(x.result)||!text(x.key,200))throw Error('Historique invalide.');ids.add(x.id);}
 return d;
}
export function canPlay(d,now=Date.now()){return now>=Date.parse(d.pack.issued)-300000&&now<Date.parse(d.pack.expires)}
export function statusFor(d,g,p){const key=operationKey(g,p);if(d.pending.some(x=>operationKey(x.game,x.payload)===key))return 'pending';const old=d.receipts.find(x=>x.key===key&&successful(x.result));return old?'confirmed':''}
export function successful(r){return !['incorrect','imprecise','outside'].includes(r.status)}
export function queue(d,game,payload,now=Date.now(),id=crypto.randomUUID()){
 if(!canPlay(d,now))throw Error('Pack expiré. Synchronise les opérations restantes.');
 checkPayload(d.pack,game,payload);
 if(d.pending.length+d.receipts.length>=250)throw Error('Limite de 250 opérations : synchronise et renouvelle le pack.');
 if(statusFor(d,game,payload)&&game!=='plates')throw Error('Découverte déjà en attente ou confirmée.');
 if(game==='plates'&&statusFor(d,game,payload)==='pending')throw Error('Plaque déjà en attente. Synchronise avant un nouvel aperçu.');
 if(!UUID.test(id)||d.pending.some(o=>o.id===id)||d.receipts.some(o=>o.id===id))throw Error('Opération invalide.');
 return {...d,pending:[...d.pending,{id,game,payload:structuredClone(payload),captured:new Date(now).toISOString()}]};
}
export function acknowledge(d,id,r){
 const x=d.pending.find(x=>x.id===id);
 if(!x||!r||r.receipt!==id||!Number.isInteger(r.personal)||!Number.isInteger(r.family)||r.personal<0||r.family<0)throw Error('Confirmation serveur invalide.');
 return {...d,pending:d.pending.filter(x=>x.id!==id),receipts:[...d.receipts,{id,game:x.game,key:operationKey(x.game,x.payload),result:r,captured:x.captured}],quizChoices:x.game==='quiz'?[]:d.quizChoices};
}
export function discard(d,id){return {...d,pending:d.pending.filter(x=>x.id!==id)}}
export function nextDestination(plan,now=Date.now()){
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now+DAY));
 const s=[...(plan?.stages||[])].sort((a,b)=>a.start_date.localeCompare(b.start_date)).find(x=>x.start_date<=day&&x.end_date>=day)||[...(plan?.stages||[])].sort((a,b)=>a.start_date.localeCompare(b.start_date)).find(x=>x.start_date>=day);
 return s?{day:day<s.start_date?s.start_date:day,city:s.city||s.name}:null;
}
