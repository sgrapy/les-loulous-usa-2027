import {DAYS} from '../preparation/model.js?v=0.8.12';
import {FIELDS,CATEGORIES,can} from '../statistics/daily-model.js?v=0.8.12';
import {readStatsVault,clearStatsVault,decryptStats,saveStats,STATS_KEY} from './vault.js?v=0.8.12';
import {summarizeDraft,numberLabel} from './summary.js?v=0.8.12';
import {queueEdit,discard,rowKey} from './model.js?v=0.8.12';
const node=(tag,t='')=>{const n=document.createElement(tag);n.textContent=t;return n};
const btn=(t,fn)=>{const b=node('button',t);b.type='button';b.onclick=fn;return b};
const field=(label,input)=>{const l=node('label',label);l.append(input);return l};
const select=(items,value)=>{const c=node('select');for(const [v,t] of items){const o=node('option',t);o.value=v;c.append(o)}c.value=value;return c};
export function renderOfflineStats(host){
 if(!host)return;host.append(node('h2','Statistiques hors connexion'),node('p','Copie chiffrée distincte du carnet, valide 7 jours. Les droits ne peuvent pas être revérifiés sans réseau.'));
 const phrase=node('input');phrase.type='password';phrase.autocomplete='off';phrase.maxLength=256;
 const form=node('form'),status=node('p'),body=node('div');status.setAttribute('role','status');form.append(field('Phrase secrète des statistiques',phrase),node('button','Déverrouiller les statistiques'));host.append(form,status,body);
 let draft=null,secret='',raw=null,epoch=0,busy=false,last=0,selectedDay='',selectedCategory='';
 function lock(msg='Statistiques verrouillées.'){epoch++;draft=null;secret='';raw=null;busy=false;phrase.value='';body.replaceChildren();form.hidden=false;status.textContent=msg}
 const touch=()=>{if(draft)last=Date.now()};
 async function persist(next){if(!draft||busy)return;busy=true;const e=epoch;try{const saved=await saveStats(raw,next,secret,()=>e===epoch&&Date.now()<draft?.expires);if(e!==epoch)return;raw=saved;draft=next;touch();draw();status.textContent='Enregistré et chiffré sur cet appareil.'}catch(err){if(e===epoch)status.textContent=err.message}finally{if(e===epoch)busy=false}}
 function draw(){body.replaceChildren();if(!draft)return;const p=draft.projection;
 body.append(node('p','Copie du '+new Date(p.generated_at).toLocaleString('fr-FR')+' · '+draft.pending.length+' relevé(s) en attente · expire le '+new Date(draft.expires).toLocaleString('fr-FR')),btn('Verrouiller les statistiques',()=>lock()));
 const summaries=summarizeDraft(draft);if(summaries.length){
 const summary=node('details');summary.open=true;summary.append(node('summary','Tableau de bord hors connexion'),node('p','Relevés validés uniquement. Les modifications locales sont signalées ; les valeurs absentes ne sont pas assimilées à zéro.'));
 for(const a of summaries){const card=node('details');card.append(node('summary',a.metric.label+' : '+numberLabel(a.total)+(a.total===null?'':' '+a.metric.unit)+' · '+a.known+'/'+a.days+' jours'+(a.local?' · local':'')),node('p',a.partial?'Couverture partielle du voyage.':'Période renseignée.'));
 const list=node('ul');for(const r of a.series)list.append(node('li',r.day+' : '+numberLabel(r.value)+(r.value===null?'':' '+a.metric.unit)+(r.draft?' · brouillon':'')+(r.local?' · en attente':'')));card.append(list);summary.append(card);}
 body.append(summary);}
 const cats=Object.keys(p.permissions).filter(c=>Object.hasOwn(FIELDS,c));if(cats.length){const date=select(DAYS.filter(d=>d>=p.from&&d<=p.to).map(d=>[d,d]),selectedDay>=p.from&&selectedDay<=p.to?selectedDay:p.from),cat=select(cats.map(c=>[c,CATEGORIES[c]]),cats.includes(selectedCategory)?selectedCategory:cats[0]),editor=node('div');body.append(field('Date du relevé',date),field('Catégorie',cat),editor);
 function edit(){selectedDay=date.value;selectedCategory=cat.value;editor.replaceChildren();const base=p.daily.find(r=>r.day===date.value&&r.category===cat.value),pending=draft.pending.find(r=>rowKey(r.day,r.category)===rowKey(date.value,cat.value)),r=pending||base,writable=can(p.permissions,cat.value,base&&!base.deleted?'update':'create'),inputs={};
 editor.append(node('p',pending?'En attente de synchronisation':base&&!base.deleted?'Copie du relevé serveur':'Aucun relevé'));
 for(const [k,label,max,step,min=0] of FIELDS[cat.value]){const c=node('input');c.type='number';c.min=String(min);c.max=String(max);c.step=String(step||.01);c.value=r?.values?.[k]??'';c.disabled=!writable;inputs[k]=c;editor.append(field(label,c))}
 const valid=node('input');valid.type='checkbox';valid.checked=!!r?.validated;valid.disabled=!writable;editor.append(field('Valider le relevé',valid));
 if(writable)editor.append(btn('Enregistrer le relevé hors connexion',()=>{try{void persist(queueEdit(draft,date.value,cat.value,Object.fromEntries(Object.entries(inputs).map(([k,c])=>[k,c.value])),valid.checked))}catch(e){status.textContent=e.message}}));
 if(pending)editor.append(btn('Annuler cette modification locale',()=>{if(confirm('Abandonner ce relevé en attente ?'))void persist(discard(draft,pending))}));
 }date.onchange=cat.onchange=edit;edit()}
 const list=node('ul');for(const q of draft.pending)list.append(node('li',q.day+' · '+CATEGORIES[q.category]));body.append(node('h3','À synchroniser'),list);
 if(p.reports.length){body.append(node('h3','Bilans personnels (lecture seule)'));for(const r of p.reports){const d=node('details');d.append(node('summary',r.day+' · '+r.payload.title));for(const [k,v] of Object.entries(r.payload))if(k!=='title')d.append(node('p',k+' : '+v));body.append(d)}}
 if(p.transport.length){body.append(node('h3','Registre transport (lecture seule)'));for(const r of p.transport){const d=node('details');d.append(node('summary',(r.day||'Voyage')+' · '+r.kind));for(const [k,v] of Object.entries(r.payload))d.append(node('p',k+' : '+v));body.append(d)}}
 }
 form.onsubmit=async e=>{e.preventDefault();const p=phrase.value,stored=readStatsVault(),stamp=++epoch;phrase.value='';try{const next=await decryptStats(stored,p);if(stamp!==epoch||stored!==readStatsVault())return;draft=next;raw=stored;secret=p;last=Date.now();form.hidden=true;draw();status.textContent='Statistiques déverrouillées.'}catch(err){if(stamp===epoch)lock(err.message)}};
 host.append(btn('Effacer la copie de statistiques',()=>{if(confirm('Effacer définitivement cette copie et tous ses relevés non synchronisés ?')){clearStatsVault();lock('Copie effacée.')}}));
 for(const event of ['pointerdown','keydown','input'])document.addEventListener(event,touch,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)lock()});window.addEventListener('pagehide',()=>lock());window.addEventListener('storage',e=>{if(e.key===STATS_KEY)lock('La copie a changé.')});setInterval(()=>{if(draft&&(Date.now()>=draft.expires||Date.now()-last>=300000))lock('Statistiques verrouillées après inactivité ou expiration.')},1000);
}
