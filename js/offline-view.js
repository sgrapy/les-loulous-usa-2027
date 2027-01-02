import {renderGamePack} from './modules/games/offline-ui.js?v=0.9.12';
import {renderOfflineStats} from './modules/stats-transfer/offline-ui.js?v=0.9.12';
import {renderMapPacks} from './modules/offline-maps/ui.js?v=0.9.12';
import {readOfflineSnapshot,clearOfflineSnapshot,decryptSnapshot,OFFLINE_KEY,offlineVersion,decryptDraft,encryptDraft,compareStoreOffline,draftLock} from './services/offline.js?v=0.9.12';
import {normalizePlan,normalizeRecord,defaults,newId,DAYS,dateLabel,dateNow,dayItems,CATEGORIES,STATUSES} from './modules/preparation/model.js?v=0.9.12';
import {pendingChanges} from './modules/preparation/offline-merge.js?v=0.9.12';
const $=id=>document.getElementById(id);
let plan=null,draft=null,secret='',raw=null,expiry=0,generation=0,busy=false,lastActivity=0;
const available=()=>!!plan&&Date.now()<expiry;
function node(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
function card(title,lines){const a=node('article','');a.append(node('h3',title));for(const line of lines.filter(Boolean))a.append(node('p',line));return a}
function button(label,fn){const b=node('button',label);b.type='button';b.onclick=fn;return b;}
function lock(message='Copie verrouillée.'){generation++;plan=null;draft=null;secret='';raw=null;expiry=0;lastActivity=0;busy=false;$('viewer').hidden=true;$('unlock').hidden=false;$('phrase').value='';for(const id of ['info','day','stages','places','editor','pending'])$(id).replaceChildren();$('status').textContent=message;}
function writable(){return available()&&!!draft&&!busy}
function touch(){if(plan)lastActivity=Date.now()}
function info(){
 const revision=draft?.base.revision??'ancienne copie';
 $('info').replaceChildren(node('p','Révision '+revision+' · Expire le '+new Date(expiry).toLocaleString('fr-FR')),node('p',navigator.onLine===false?'Hors connexion — sauvegarde sur cet appareil':'Réseau disponible — synchronise dans l’espace voyageurs après reconnexion.'));
 const changes=draft?pendingChanges(draft.base.document,plan):[];
 $('pending').replaceChildren(node('h2','Synchronisation'),node('p',draft?changes.length+' fiche(s) en attente · '+Math.ceil((raw?.length||0)/1024)+' Kio chiffrés.':'Ancienne copie : lecture seule. Crée un nouveau coffre depuis le site.'));
 if(draft){
  const list=node('ul','');for(const ch of changes)list.append(node('li',({added:'Ajout',modified:'Modification',deleted:'Suppression'}[ch.type])+ ' · '+ch.title));$('pending').append(list,node('p','Dernière copie serveur : '+new Date(draft.lastSync).toLocaleString('fr-FR')));
 }
 $('edit-actions').hidden=!draft;
}
async function persist(next){
 if(!writable())return false;
 const proposal={...draft,document:normalizePlan(next)};busy=true;const stamp=generation,expected=raw,key=secret;
 $('status').textContent='Chiffrement et enregistrement local…';
 try{
  const encrypted=await encryptDraft(proposal,key);
  const saved=await draftLock(()=>{if(stamp!==generation||!available())return false;compareStoreOffline(expected,encrypted);return true;});
  if(!saved||stamp!==generation)return false;
  raw=encrypted;draft=proposal;plan=proposal.document;touch();$('editor').replaceChildren();draw();$('status').textContent='Modification enregistrée et chiffrée sur cet appareil.';return true;
 }catch(e){if(stamp===generation)$('status').textContent='Non enregistré : '+e.message;return false;}
 finally{if(stamp===generation)busy=false;}
}
function toggle(e){if(!writable())return;const next=structuredClone(plan);const row=next.events.find(x=>x.id===e.id);row.status=row.status==='fait'?(e.id.startsWith('daytask-')?'a_confirmer':'prevu'):'fait';void persist(next);}
function editor(kind,old=null,type='activity'){
 if(!writable())return;touch();
 const date=$('date').value,r=old?{...old}:{...defaults(kind),id:newId()};
 if(!old&&kind==='events'){
  r.date=date;r.category=type==='task'?'pratique':type==='note'?'autre':'visite';
  if(type!=='activity')r.id=(type==='task'?'daytask-':'daymeta-')+date+'-'+(type==='note'?'note-':'')+newId().slice(0,12);
 }
 const form=node('form',''),controls={},edit=$('editor');
 function field(k,label,opts={},choices=null){const l=node('label',label),input=document.createElement(choices?'select':opts.textarea?'textarea':'input');if(choices){for(const [v,t] of choices){const o=node('option',t);o.value=v;input.append(o)}}else if(!opts.textarea)input.type=opts.type||'text';if(opts.max)input.maxLength=opts.max;if(opts.required)input.required=true;if(opts.type==='number')input.step='any';input.value=r[k]??'';controls[k]=input;l.append(input);form.append(l);}
 if(kind==='events'){
  const special=r.id.startsWith('daymeta-')||r.id.startsWith('daytask-');
  field('title','Titre',{max:120,required:true});
  if(!special){field('start','Début (heure locale)',{type:'time'});field('end','Fin (heure locale)',{type:'time'});field('category','Catégorie',{},Object.entries(CATEGORIES));field('place_id','Lieu associé',{},[['','Aucun'],...plan.places.map(p=>[p.id,p.name])]);}
  if(!r.id.startsWith('daymeta-'))field('status','Statut',{},Object.entries(STATUSES));
 }else{
  field('name','Nom du lieu',{max:120,required:true});field('city','Ville',{max:120});field('state','État',{max:120});field('category','Catégorie',{},Object.entries(CATEGORIES));field('address','Adresse',{max:250});field('latitude','Latitude',{type:'number'});field('longitude','Longitude',{type:'number'});
 }
 field('notes','Notes privées',{textarea:true,max:1200});
 const submit=node('button','Enregistrer sur cet appareil');submit.type='submit';form.append(submit,button('Annuler',()=>edit.replaceChildren()));
 form.onsubmit=async e=>{e.preventDefault();if(!writable())return;try{
  const v={...r};for(const [k,c] of Object.entries(controls))v[k]=['latitude','longitude'].includes(k)?(c.value===''?null:Number(c.value)):c.value;
  const row=normalizeRecord(kind,v),next=structuredClone(plan);if(old)next[kind]=next[kind].map(x=>x.id===old.id?row:x);else next[kind].push(row);
  submit.disabled=true;await persist(normalizePlan(next));submit.disabled=false;
 }catch(err){$('status').textContent=err.message;submit.disabled=false;}};
 edit.replaceChildren(node('h2',old?'Modifier la fiche':kind==='places'?'Nouveau lieu':type==='task'?'Nouvelle tâche':type==='note'?'Nouvelle note':'Nouvelle activité'),form);edit.scrollIntoView?.({block:'start'});
}
function day(){if(!available()){if(plan)lock('Copie expirée. Reconnecte-toi pour la récupérer.');return}
 const d=$('date').value,items=dayItems(plan,d);$('day').replaceChildren(node('h2',dateLabel(d)));
 for(const s of plan.stages.filter(s=>d>=s.start_date&&d<=s.end_date))$('day').append(node('p','Étape : '+s.name));
 const meta=items.filter(e=>e.id.startsWith('daymeta-')),tasks=items.filter(e=>e.id.startsWith('daytask-')),program=items.filter(e=>!e.id.startsWith('daymeta-')&&!e.id.startsWith('daytask-'));
 for(const e of meta.sort((a,b)=>Number(b.id.endsWith('-title'))-Number(a.id.endsWith('-title')))){const c=card(e.title,[e.notes]);if(draft)c.append(button('Modifier',()=>editor('events',e)));$('day').append(c);}
 if(tasks.length){$('day').append(node('h3','À préparer · '+tasks.filter(e=>e.status==='fait').length+'/'+tasks.length));for(const e of tasks){const c=card((e.status==='fait'?'✓ ':'□ ')+e.title,[e.notes]);if(draft){c.append(button(e.status==='fait'?'Rouvrir':'Cocher',()=>toggle(e)),button('Modifier',()=>editor('events',e)));}$('day').append(c);}}
 if(program.length)$('day').append(node('h3','Programme'));
 for(const e of program){const c=card(e.title,[[e.start,e.end].filter(Boolean).join(' – '),CATEGORIES[e.category]+' · '+STATUSES[e.status],plan.places.find(p=>p.id===e.place_id)?.name,e.notes]);if(draft){if(e.status!=='annule')c.append(button(e.status==='fait'?'Rétablir':'Marquer réalisée',()=>toggle(e)));c.append(button('Modifier',()=>editor('events',e)));}$('day').append(c);}
 if(!items.length)$('day').append(node('p','Aucune activité prévue.'));
}
function draw(){
 info();day();
 $('stages').replaceChildren(...plan.stages.map(s=>card(s.name,[s.city,s.state,dateLabel(s.start_date)+' – '+dateLabel(s.end_date),s.notes])));
 $('places').replaceChildren(...plan.places.map(p=>{const c=card(p.name,[p.city,p.state,p.address,CATEGORIES[p.category],p.description,p.history,p.anecdotes,p.practical,p.opening_hours,p.price,p.visit_duration,p.source,p.verified_at,p.notes]);if(draft)c.append(button('Modifier',()=>editor('places',p)));return c;}));
}
for(const d of DAYS){const o=node('option',dateLabel(d));o.value=d;$('date').append(o);}
$('date').value=DAYS.includes(dateNow())?dateNow():DAYS[0];
$('date').onchange=()=>{touch();$('editor').replaceChildren();day();};
$('add-event').onclick=()=>editor('events');$('add-task').onclick=()=>editor('events',null,'task');$('add-note').onclick=()=>editor('events',null,'note');$('add-place').onclick=()=>editor('places');
$('unlock-form').onsubmit=async e=>{e.preventDefault();const stored=readOfflineSnapshot(),phrase=$('phrase').value,stamp=++generation;$('phrase').value='';
 if(!stored){lock('Aucune copie locale sur cet appareil.');return}
 $('status').textContent='Déchiffrement…';
 try{
  if(offlineVersion(stored)===2){
   const result=await decryptDraft(stored,phrase);if(stamp!==generation||readOfflineSnapshot()!==stored)return;
   draft=result;plan=result.document;expiry=result.expires;secret=phrase;raw=stored;
  }else{
   const result=await decryptSnapshot(stored,phrase);if(stamp!==generation||readOfflineSnapshot()!==stored)return;
   draft=null;plan=normalizePlan(result.snapshot.document);expiry=result.expires;raw=stored;
  }
  $('viewer').hidden=false;$('unlock').hidden=true;touch();draw();$('status').textContent='Coffre déverrouillé.';
 }catch(err){if(stamp===generation)lock(err.message);}
};
$('lock').onclick=()=>lock();$('erase').onclick=()=>{if(confirm('Effacer définitivement la copie ET les modifications non synchronisées sur cet appareil ?')){clearOfflineSnapshot();lock('Copie effacée.')}};
window.addEventListener('storage',e=>{if(e.key===OFFLINE_KEY)lock('La copie locale a changé.')});
for(const event of ['pointerdown','keydown','input'])document.addEventListener(event,touch,{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)lock()});
window.addEventListener('pagehide',()=>lock());
window.addEventListener('online',()=>{if(plan)info()});window.addEventListener('offline',()=>{if(plan)info()});
setInterval(()=>{if(plan&&Date.now()>=expiry)lock('Copie expirée. Reconnecte-toi pour la récupérer.');else if(plan&&Date.now()-lastActivity>=300000)lock('Verrouillage après 5 minutes d’inactivité.')},1000);
if(!readOfflineSnapshot())$('status').textContent='Aucune copie locale disponible.';
renderMapPacks(document.getElementById('map-packs'));

renderOfflineStats(document.getElementById('offline-stats'));

void renderGamePack(document.getElementById('offline-games'));
