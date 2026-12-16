import {renderMapPacks} from './modules/offline-maps/ui.js';
import {readOfflineSnapshot,clearOfflineSnapshot,decryptSnapshot,OFFLINE_KEY} from './services/offline.js';
import {normalizePlan,DAYS,dateLabel,dayItems,CATEGORIES,STATUSES} from './modules/preparation/model.js';
const $=id=>document.getElementById(id);
let plan=null,expiry=0,generation=0;
function node(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
function card(title,lines){const a=node('article','');a.append(node('h3',title));for(const line of lines.filter(Boolean))a.append(node('p',line));return a}
function lock(message='Copie verrouillée.'){generation++;plan=null;expiry=0;$('viewer').hidden=true;$('unlock').hidden=false;$('phrase').value='';for(const id of ['info','day','stages','places'])$(id).replaceChildren();$('status').textContent=message;}
function day(){if(!plan)return;if(Date.now()>=expiry){clearOfflineSnapshot();lock('Copie expirée.');return}
 const d=$('date').value;const items=dayItems(plan,d);$('day').replaceChildren(node('h2',dateLabel(d)));
 for(const s of plan.stages.filter(s=>d>=s.start_date&&d<=s.end_date))$('day').append(node('p','Étape : '+s.name));
 const meta=items.filter(e=>e.id.startsWith('daymeta-')),tasks=items.filter(e=>e.id.startsWith('daytask-')),program=items.filter(e=>!e.id.startsWith('daymeta-')&&!e.id.startsWith('daytask-'));
 for(const e of meta.sort((a,b)=>Number(b.id.endsWith('-title'))-Number(a.id.endsWith('-title'))))$('day').append(card(e.title,[e.notes]));
 if(tasks.length){$('day').append(node('h3','À préparer · '+tasks.filter(e=>e.status==='fait').length+'/'+tasks.length));for(const e of tasks)$('day').append(card((e.status==='fait'?'✓ ':'□ ')+e.title,[e.notes]));}
 if(program.length)$('day').append(node('h3','Programme'));
 for(const e of program)$('day').append(card(e.title,[[e.start,e.end].filter(Boolean).join(' – '),CATEGORIES[e.category]+' · '+STATUSES[e.status],plan.places.find(p=>p.id===e.place_id)?.name,e.notes]));
 if(!items.length)$('day').append(node('p','Aucune activité prévue.'));
}
for(const d of DAYS){const o=node('option',dateLabel(d));o.value=d;$('date').append(o);}
$('date').onchange=day;
$('unlock-form').onsubmit=async e=>{e.preventDefault();const raw=readOfflineSnapshot(),secret=$('phrase').value,stamp=++generation;$('phrase').value='';
 if(!raw){lock('Aucune copie locale sur cet appareil.');return}
 $('status').textContent='Déchiffrement…';
 try{const result=await decryptSnapshot(raw,secret);if(stamp!==generation)return;
  plan=normalizePlan(result.snapshot.document);expiry=result.expires;
  $('info').replaceChildren(node('p','Révision '+result.snapshot.revision+' · Copie du '+new Date(result.created).toLocaleString('fr-FR')+' · Expire le '+new Date(expiry).toLocaleString('fr-FR')));
  $('stages').replaceChildren(...plan.stages.map(s=>card(s.name,[s.city,s.state,dateLabel(s.start_date)+' – '+dateLabel(s.end_date),s.notes])));
  $('places').replaceChildren(...plan.places.map(p=>card(p.name,[p.city,p.state,p.address,CATEGORIES[p.category],p.description,p.history,p.anecdotes,p.practical,p.opening_hours,p.price,p.visit_duration,p.source,p.verified_at,p.notes])));
  $('viewer').hidden=false;$('unlock').hidden=true;$('status').textContent='Copie locale déverrouillée.';day();
 }catch(err){if(stamp!==generation)return;if(err.message.startsWith('Copie expirée'))clearOfflineSnapshot();lock(err.message);}
};
$('lock').onclick=()=>lock();
$('erase').onclick=()=>{if(confirm('Effacer définitivement la copie sur cet appareil ?')){clearOfflineSnapshot();lock('Copie effacée.')}};
window.addEventListener('storage',e=>{if(e.key===OFFLINE_KEY)lock('La copie locale a changé.')});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&plan)lock()});
window.addEventListener('pagehide',()=>lock());
setInterval(()=>{if(plan&&Date.now()>=expiry){clearOfflineSnapshot();lock('Copie expirée.')}},1000);
if(!readOfflineSnapshot())$('status').textContent='Aucune copie locale disponible.';

renderMapPacks(document.getElementById('map-packs'));
