import {pending,read,add,remove,deliver,seal,progress} from './outbox.js?v=0.8.17';
import {Auth} from '../../services/auth.js?v=0.8.17';
import {create as el} from '../../utils/dom.js?v=0.8.17';
export function queuePanel(panel,owner,live,refresh,capture,clear){
 const box=el('details','photo-queue'),title=el('summary'),key=el('input'),note=el('p'),list=el('div'),auto=el('input'),label=el('label');
 let running=false,timer,closed=false;
 const active=()=>!closed&&live();
 key.type='password';key.autocomplete='off';key.placeholder='Phrase secrète · 12 caractères minimum';key.maxLength=256;
 key.setAttribute('aria-label','Phrase de la file photo');
 auto.type='checkbox';label.append(auto,' Reprendre en Wi-Fi détecté pendant 5 min');
 note.role='status';
 function button(name,fn){
  const b=el('button','btn outline',name);b.type='button';
  b.onclick=()=>run(fn);return b;
 }
 async function run(fn){
  if(running||panel.disabled||!active())return;
  running=panel.disabled=true;
  try{await fn()}catch(e){note.textContent=({EXPIRED:'Délai de 7 jours dépassé. Copie conservée, synchronisation bloquée.',CONFLICT:'Le brouillon distant diffère. Vérifie le journal avant de retirer la copie.',DUPLICATE:'Photo en double. Copie conservée.',DENIED:'Accès suspendu.'})[e.message]||'Opération interrompue. Vérifie la phrase, la connexion, les droits et le stockage.'}
  finally{running=panel.disabled=false;await render().catch(()=>note.textContent='Stockage local indisponible.')}
 }
 async function render(){
  const ids=await pending(owner);if(!active())return;
  title.textContent='Brouillons sur cet appareil · '+ids.length+' en attente';
  list.replaceChildren();
  for(const id of ids){
   const r=await read(id);if(!r||!active())continue;
   const line=el('div','',new Date(r.created).toLocaleString('fr-FR')+' · '+(r.data.byteLength/1e6).toFixed(2)+' Mo ');
   line.append(button('Supprimer',async()=>{if(confirm('Supprimer définitivement cette copie locale ?'))await remove(id)}));
   list.append(line);
  }
 }
 const save=button('Garder hors connexion',async()=>{
  const item=capture();
  if(!item||key.value.length<12){note.textContent='Choisis des photos pour un nouveau moment et saisis au moins 12 caractères.';return}
  if(!confirm('Garder ce moment privé pendant 7 jours ? Les destinataires seront à choisir après synchronisation.'))return;
  const r=await seal(owner,key.value,item.fields,item.rows);
  if(!active())return;
  await add(r);if(!active()){await remove(r.id);return}
  clear();note.textContent='Copie chiffrée enregistrée. Conserve ta phrase.';
 });
 const wifi=()=>navigator.connection?.type==='wifi';
 async function sync(manual){
  if(!key.value||!navigator.onLine){note.textContent='Connexion et phrase secrète nécessaires.';return}
  if(manual&&!wifi()&&!confirm('Wi-Fi non confirmé. Utiliser le réseau actuel ?'))return;
  const phrase=key.value,ok=()=>active()&&key.value===phrase&&(manual||auto.checked&&wifi());
  let n=0;
  for(const id of await pending(owner)){
   if(!ok())break;
   const r=await read(id);if(!r)continue;
   note.textContent='Synchronisation du brouillon '+(n+1)+'…';
   await deliver(r,phrase,owner,Auth,ok,c=>progress(r,phrase,c));
   if(!ok())break;
   await remove(id);n++;await refresh();
  }
  note.textContent=n+' brouillon(s) privé(s) confirmé(s).';
 }
 function lock(){key.value='';auto.checked=false}
 function arm(){clearTimeout(timer);timer=setTimeout(lock,300000)}
 key.oninput=arm;
 const retry=()=>{if(auto.checked&&wifi()&&key.value)run(()=>sync(false))};
 auto.onchange=()=>{arm();retry()};
 window.addEventListener('online',retry);navigator.connection?.addEventListener?.('change',retry);
 box.append(title,el('p','','Nouveaux moments uniquement. Synchronisation privée, diffusion manuelle. Utilise la même phrase pour toute la file. Synchronise sous 7 jours. La déconnexion efface les copies.'),key,save,label,button('Synchroniser maintenant',()=>sync(true)),note,list);
 panel.append(box);render().catch(()=>title.textContent='Stockage local indisponible');
 return ()=>{closed=true;lock();clearTimeout(timer);window.removeEventListener('online',retry);navigator.connection?.removeEventListener?.('change',retry)};
}
