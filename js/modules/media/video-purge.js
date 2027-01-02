import {Auth} from '../../services/auth.js?v=0.9.11';
import {create as el} from '../../utils/dom.js?v=0.9.11';
export const videoPhrase='SUPPRIMER VIDEOS ET VLOGS';
export function canConfirmVideo(p,text){return !!p?.token&&p.blocked===0&&(p.videos+p.vlogs>0)&&text===videoPhrase;}
export function videoPurgePanel(host,s,reload){
 const box=el('details','media-panel purge-panel'),msg=el('p'),area=el('div');
 const open=el('button','btn outline','Afficher les vidéos et vlogs');open.type='button';
 msg.role='status';box.append(el('summary','','Nettoyage des vidéos et vlogs · tous les comptes'),
 el('p','','Une suppression de vlog seul conserve ses clips et sa photo de couverture. Supprimer une vidéo retire aussi les vlogs qui l’utilisent (avec leurs commentaires et réactions), mais conserve les autres clips. Les liens vers les vidéos dans les albums sont retirés. Les publications utilisant un clip supprimé repassent en brouillon privé sans ce clip. Les autres publications, photos et audios restent en place.'),
 open,msg,area);host.append(box);
 let mode='videos_selected',offset=0,working=false;
 const selected=new Set();
 const b=(label,fn)=>{const a=el('button','btn outline',label);a.type='button';a.onclick=fn;return a;};
 async function run(fn){
  if(working||!s.alive)return;working=true;open.disabled=true;area.inert=true;s.dirty=true;
  try{await fn()}catch(e){if(s.alive){area.replaceChildren();msg.textContent='Opération non confirmée ('+(e?.code||e?.message||'erreur')+'). Actualise l’inventaire. Si nécessaire, reprends la suppression B2 après vérification des droits.';}}
  finally{working=false;open.disabled=false;area.inert=false;s.dirty=false;}
 }
 async function drain(n){
  area.replaceChildren();const bar=el('progress');bar.max=Math.max(1,n);bar.value=0;area.append(bar);
  for(let i=0;s.alive&&i<=n;i++){
   msg.textContent='Suppression Backblaze : '+i+' / '+n;
   const r=await Auth.media('video_purge_step');
   if(r.done===true){bar.value=bar.max;msg.textContent='Nettoyage terminé. Les copies locales des autres appareils ne sont pas effacées.';selected.clear();await reload();return;}
   if(r.done!==false)throw Error('MEDIA_DATABASE');bar.value=i+1;
  }
  if(s.alive)throw Error('MEDIA_PREVIEW_REQUIRED');
 }
 async function list(){
  area.replaceChildren();msg.textContent='Inventaire en cours…';
  const p=await Auth.media('video_purge_list',{offset});
  if(!s.alive)return;
  msg.textContent=p.video_total+' vidéo(s) · '+p.vlog_total+' vlog(s).';
  if(p.pending){area.append(b('Reprendre '+p.pending+' suppression(s) Backblaze',()=>run(()=>drain(p.pending))));return;}
  const select=el('select');select.setAttribute('aria-label','Type de nettoyage');
  for(const [id,label] of [['videos_selected','Sélectionner des vidéos'],['videos_all','Toutes les vidéos (et tous les vlogs)'],['vlogs_selected','Sélectionner des vlogs (garder les clips)'],['vlogs_all','Tous les vlogs (garder les clips)']]){
   const o=el('option','',label);o.value=id;select.append(o);
  }
  select.value=mode;select.onchange=()=>{mode=select.value;offset=0;selected.clear();void run(list);};
  const label=el('label','','Type de nettoyage');label.append(select);area.append(label);
  const isVlog=mode.startsWith('vlogs'),all=mode.endsWith('_all'),rows=isVlog?p.vlogs:p.videos,total=isVlog?p.vlog_total:p.video_total;
  if(!all){
   const count=el('p');const showCount=()=>count.textContent=selected.size+' sélectionné(s) (maximum 50)';showCount();area.append(count);
   for(const row of rows){
    const l=el('label','media-row'),c=el('input');c.type='checkbox';c.checked=selected.has(row.id);c.disabled=!isVlog&&row.state!=='ready';
    c.onchange=()=>{if(c.checked&&selected.size>=50){c.checked=false;return;}if(c.checked)selected.add(row.id);else selected.delete(row.id);showCount();};
    const date=new Date(isVlog?row.updated_at:row.created_at).toLocaleString('fr-FR');
    l.append(c,el('span','',isVlog?row.title+' · '+row.author+' · '+row.clip_count+' clip(s) · '+date:row.author+' · '+date+' · '+Math.round(row.duration_ms/1000)+' s · '+(row.bytes/1e6).toFixed(2)+' Mo · '+row.vlog_count+' vlog(s)'+(row.vlog_titles?' : '+row.vlog_titles:'')+' · '+row.state));area.append(l);
   }
   const nav=el('div','media-controls');const prev=b('Précédent',()=>{offset=Math.max(0,offset-50);void run(list)}),next=b('Suivant',()=>{offset+=50;void run(list)});prev.disabled=offset===0;next.disabled=offset+50>=total;nav.append(prev,next);area.append(nav);
  }
  area.append(b('Prévisualiser la suppression',()=>run(async()=>{
   if(!all&&!selected.size){msg.textContent='Sélectionne au moins un élément.';return;}
   const p=await Auth.media('video_purge_preview',{mode,ids:[...selected]});
   if(!s.alive)return;area.replaceChildren();
   msg.textContent=p.videos+' vidéo(s) · '+p.vlogs+' vlog(s) supprimé(s) · '+(p.bytes/1e6).toFixed(2)+' Mo récupérables après confirmation B2 · '+(p.album_links||0)+' lien(s) d’album retiré(s) · '+(p.posts||0)+' publication(s) retirée(s) du fil.';
   if(p.blocked){msg.textContent+=' Arrêt : '+p.blocked+' transfert(s) non confirmés ou versions manquantes.';return;}
   if(!p.videos&&!p.vlogs)return;
   const l=el('label','','Pour confirmer sous 5 minutes, saisis '+videoPhrase),input=el('input');input.autocomplete='off';l.append(input);
   const go=b('Supprimer définitivement',()=>run(async()=>{
    if(!canConfirmVideo(p,input.value)||!confirm('Supprimer définitivement '+p.videos+' vidéo(s) et '+p.vlogs+' vlog(s), et retirer '+(p.posts||0)+' publication(s) du fil, sur tous les comptes concernés ?'))return;
    const r=await Auth.media('video_purge_start',{token:p.token,phrase:input.value});await drain(r.pending);
   }));
   go.disabled=true;input.oninput=()=>go.disabled=!canConfirmVideo(p,input.value);
   area.append(l,go,b('Annuler / retour',()=>run(list)));
  })));
 }
 open.onclick=()=>run(list);
}
