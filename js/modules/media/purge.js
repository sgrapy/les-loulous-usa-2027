import {Auth} from '../../services/auth.js?v=0.8.26';
import {create as el} from '../../utils/dom.js?v=0.8.26';
export const phrase='VIDER PHOTOS ET JOURNAL';
export function canStart(p,text){
 return !!p?.token&&p.pending===0&&p.blocked===0&&(p.photos>0||p.posts>0)&&text===phrase;
}
export function purgePanel(host,s,reload){
 const box=el('details','media-panel purge-panel'),msg=el('p'),area=el('div'),preview=el('button','btn outline','Prévisualiser le nettoyage');
 preview.type='button';msg.role='status';
 box.append(el('summary','','Nettoyage définitif · tous les comptes'),el('p','','Supprime toutes les photos enregistrées, miniatures, fiches GPS, votes photo et toutes les publications du journal, y compris les brouillons, stories, archives, discussions et sondages associés. Conserve les comptes, vidéos, audios, livre d’or et planning. Sauvegarde les contenus utiles et vide les files locales avant de continuer.'),preview,msg,area);
 host.append(box);
 async function run(fn){
  if(preview.disabled||!s.alive)return;
  preview.disabled=true;area.inert=true;
  try{await fn()}catch{area.replaceChildren();msg.textContent='Opération non confirmée. Relance la prévisualisation. Si des fichiers restent en attente, vérifie les droits de suppression B2 et reprends le nettoyage.'}
  finally{preview.disabled=false;area.inert=false}
 }
 async function drain(n){
  area.replaceChildren();let i=0;
  while(s.alive){
   msg.textContent='Suppression Backblaze · '+i+' / '+n;
   const result=await Auth.media('purge_step');
   if(result.done===true){msg.textContent='Nettoyage terminé. Les autres appareils peuvent encore contenir des copies locales.';await reload();return}
   if(result.done!==false||++i>n)throw Error();
  }
 }
 preview.onclick=()=>run(async()=>{
  area.replaceChildren();msg.textContent='Inventaire…';
  const p=await Auth.media('purge_preview');
  msg.textContent=p.photos+' photo(s) avec miniatures · '+(p.bytes/1e6).toFixed(2)+' Mo · '+p.posts+' publication(s) du journal.';
  const go=el('button','btn','Supprimer définitivement');go.type='button';
  if(p.pending){go.textContent='Reprendre les '+p.pending+' suppressions B2 déjà confirmées';go.onclick=()=>run(()=>drain(p.pending));area.append(go);return}
  if(p.blocked){msg.textContent+=' Arrêt de sécurité. '+p.blocked+' transfert(s) incomplets ou versions non identifiées.';return}
  if(!p.photos&&!p.posts)return;
  const label=el('label','','Pour confirmer sous 5 minutes, saisis '+phrase),input=el('input');input.autocomplete='off';label.append(input);
  go.disabled=true;input.oninput=()=>go.disabled=!canStart(p,input.value);
  go.onclick=()=>run(async()=>{
   if(!canStart(p,input.value)||!confirm('Effacer définitivement '+p.photos+' photo(s) et '+p.posts+' publication(s) de TOUS les comptes ? Cette action est irréversible.'))return;
   const result=await Auth.media('purge_start',{token:p.token,phrase:input.value});await drain(result.pending);
  });
  area.append(label,go);
 });
}
