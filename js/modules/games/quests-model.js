export const DIFFICULTIES=['facile','moyen','difficile','légendaire'];
export function normalizeQuests(d){
 if(!d||!Array.isArray(d.catalog)||![d.xp,d.family_xp].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('GAME_INVALID');
 const ids=new Set();
 for(const q of d.catalog){
  if(typeof q.code!=='string'||ids.has(q.code)||![q.title,q.destination,q.description].every(x=>typeof x==='string')||!DIFFICULTIES.includes(q.difficulty)||!Number.isInteger(q.total)||q.total<1||q.total>20||!Number.isInteger(q.done)||q.done<0||q.done>q.total||typeof q.paused!=='boolean'||typeof q.finished!=='boolean'||q.finished!==(q.done===q.total)||!Array.isArray(q.history)||q.history.length!==q.done)throw Error('GAME_INVALID');
  ids.add(q.code);const s=q.current;
  if(q.finished?s!==null:(!s||s.pos!==q.done+1||!['answer','gps','manual'].includes(s.kind)||typeof s.prompt!=='string'||typeof s.title!=='string'||!Array.isArray(s.hints)||!Number.isInteger(s.hint_total)||s.hint_total<0||s.hint_total>2||s.hints.length>s.hint_total||s.hints.some(x=>typeof x!=='string')))throw Error('GAME_INVALID');
 }
 return d;
}
export function filterQuests(data,{query='',destination='',difficulty='',state=''}={}){
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 return data.catalog.filter(q=>(!destination||q.destination===destination)&&(!difficulty||q.difficulty===difficulty)&&(!state||(state==='done'?q.finished:state==='paused'?q.paused:!q.finished&&!q.paused))&&norm([q.title,q.destination,q.description].join(' ')).includes(norm(query)));
}
export function resultMessage(r){
 if(!r||!Number.isInteger(r.personal)||!Number.isInteger(r.family)||r.personal<0||r.family<0)throw Error('GAME_INVALID');
 switch(r.status){
  case 'validated':return (r.finished?'🎉 Aventure terminée !':'Étape validée !')+' · +'+r.personal+' XP personnels · +'+r.family+' XP familiaux.';
  case 'incorrect':return 'Réponse incorrecte. Réessaie ou demande un indice.';
  case 'imprecise':return 'GPS trop imprécis. Attends un meilleur signal ou utilise la validation manuelle.';
  case 'outside':return 'Hors de la zone. '+(Number.isFinite(r.remaining)?'Environ '+Math.round(r.remaining/100)/10+' km jusqu’au bord de la zone. ':'')+'Ne te déplace pas uniquement pour le jeu.';
  case 'hint':return 'Indice révélé.';
  case 'pause':return 'Aventure mise en pause.';
  case 'resume':return 'Aventure reprise.';
  default:throw Error('GAME_INVALID');
 }
}
