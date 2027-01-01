import {batchProgress} from './progress.js?v=0.8.32';
import {Auth} from '../../services/auth.js?v=0.8.32';
import {create} from '../../utils/dom.js?v=0.8.32';
import {formatBytes} from './compression.js?v=0.8.32';
import {AV_LIMITS,avSupported,prepareClip,recordMicrophone} from './av.js?v=0.8.32';
const labels={MEDIA_SOURCE_SIZE:'Fichier source vide ou trop volumineux (100 Mio maximum pour un extrait). Pour une longue vidéo, utilise Les vlogs de Mathilde.',MEDIA_AUDIO_START:'L’encodeur audio n’a pas démarré. Réessaie dans un onglet visible.',MEDIA_AV_UNSUPPORTED:'Ce navigateur ne sait pas encoder dans le format WebM demandé, ou le fichier est trop volumineux (100 Mio max.). Utilise Chrome/Edge/Android compatible.',MEDIA_RANGE:'Début ou durée invalide.',MEDIA_TOO_LARGE:'Fichier trop lourd pour la limite configurée. Raccourcis le clip ou passe en 720p.',MEDIA_CANCELLED:'Préparation annulée.',MEDIA_BACKGROUND:'Préparation interrompue : garde l’onglet visible et l’écran allumé.',MEDIA_WEBM_INVALID:'Format WebM non accepté par le serveur.',MEDIA_DECODE:'Source illisible sur cet appareil.',MEDIA_QUOTA:'Plafond commun atteint.',MEDIA_PAUSED:'Transferts suspendus.',ACCESS_DENIED:'Accès refusé.',MEDIA_NETWORK:'Transfert non confirmé. Actualise la liste.',MEDIA_PENDING_LIMIT:'Des transferts restent à vérifier.',MEDIA_INTEGRITY:'Intégrité non confirmée.',MEDIA_PROVIDER:'Stockage inaccessible.'};
const msg=e=>labels[e?.code||e?.message]||'Opération impossible ou non confirmée. '+(e?.name==='NotAllowedError'?'Autorisation microphone refusée.':'');
const btn=(label,fn)=>{const b=create('button','btn outline',label);b.type='button';b.onclick=fn;return b;};
const field=(label,el)=>{const w=create('label','media-panel');w.append(create('strong','',label),el);return w;};
export function renderAV(box,s){
 const transfer=batchProgress();const status=create('p','media-status');status.setAttribute('role','status');
 const info=create('p','');const panel=create('div','media-panel'),gallery=create('div','media-grid'),preview=create('div','media-panel');
 const kind=create('select','');for(const [v,t] of [['video','Vidéo'],['audio','Audio']]){const o=create('option','',t);o.value=v;kind.append(o);}
 const file=create('input','');file.type='file';file.accept='video/*';
 const start=create('input','');start.type='number';start.min='0';start.value='0';start.step='.1';
 const duration=create('input','');duration.type='number';duration.min='1';duration.max='30';duration.value='30';
 const quality=create('select','');for(const [v,t] of [['1080','1080p (si possible)'],['720','720p (plus léger)']]){const o=create('option','',t);o.value=v;quality.append(o);}
 const prepare=btn('Compresser localement',()=>void process(false)),mic=btn('Enregistrer au microphone',()=>void process(true)),stop=btn('Terminer l’enregistrement',()=>stopRecording?.()),cancel=btn('Annuler la préparation',()=>controller?.abort()),send=btn('Envoyer la version compressée',()=>void upload()),refresh=btn('Actualiser',()=>void load());
 let ready=null,controller=null,stopRecording=null,enabled=false,limits={video:AV_LIMITS.video,audio:AV_LIMITS.audio},items=[],page=0;
 const controls=create('div','media-controls');controls.append(prepare,mic,stop,cancel);panel.append(field('Type de média',kind),field('Fichier source (reste sur cet appareil)',file),field('Début de l’extrait (secondes)',start),field('Durée maximale (secondes)',duration),field('Qualité vidéo',quality),controls);
 box.append(create('h3','','Vidéos et messages audio privés'),create('p','','Extraits vidéo jusqu’à 30 s, audio jusqu’à 90 s. L’application réencode le média en WebM. Garde cette page visible pendant la préparation ; rien n’est envoyé avant confirmation.'),status,info,panel,transfer.box,preview,send,refresh,create('h3','','Mes médias enregistrés'),gallery);
 function update(){if(!s.alive)return;const busy=s.working;kind.disabled=file.disabled=start.disabled=duration.disabled=quality.disabled=busy;prepare.disabled=busy||!enabled;mic.disabled=busy||!enabled;stop.disabled=!stopRecording;cancel.disabled=!controller;send.disabled=busy||!enabled||!ready;refresh.disabled=busy;}
 function clear(){if(ready?.url){URL.revokeObjectURL(ready.url);s.urls.delete(ready.url);}ready=null;s.queue=[];preview.replaceChildren();}
 kind.onchange=()=>{file.value='';file.accept=kind.value==='video'?'video/*':'audio/*';duration.max=duration.value=kind.value==='video'?'30':'90';quality.disabled=kind.value==='audio';};
 async function process(isMic){
  if(s.working||!enabled)return;if(!isMic&&!file.files?.[0]){status.textContent='Choisis un fichier.';return;}
  if(ready&&!confirm('Remplacer la version préparée non envoyée ?'))return;
  clear();s.working=true;controller=new AbortController();s.cancel=()=>controller?.abort();status.textContent=isMic?'Autorise le microphone puis parle.':'Compression en temps réel…';update();
  try{
   const k=isMic?'audio':kind.value,original=isMic?null:file.files[0];
   const options={signal:controller.signal,limit:limits[k],progress:n=>{if(s.alive){status.textContent=(isMic?'Enregistrement ':'Compression ')+n+' %';transfer.update(isMic?'Enregistrement':'Compression',0,1,n,status.textContent)}},onStop:fn=>{stopRecording=fn;update();}};
   const out=isMic?await recordMicrophone(options):await prepareClip(original,k,{...options,start:Number(start.value),duration:Number(duration.value),quality:Number(quality.value)});
   if(!s.alive)return;const url=URL.createObjectURL(out.blob);s.urls.add(url);ready={...out,url};s.queue=[{state:'prepared'}];const player=create(k==='video'?'video':'audio','media-player');player.controls=true;player.preload='metadata';player.src=url;
   preview.append(player,create('p','',original?formatBytes(original.size)+' → '+formatBytes(out.blob.size):formatBytes(out.blob.size)),btn('Retirer',()=>{if(!s.working){clear();update();}}));
   transfer.update('Compression',1,1,0,'Version prête');status.textContent='Version compressée prête. Vérifie le son et l’image avant envoi.';
  }catch(e){if(s.alive)status.textContent=msg(e);}
  finally{controller=null;stopRecording=null;s.cancel=null;s.working=false;update();}
 }
 async function upload(){
  if(!ready||s.working||!enabled)return;if(!navigator.onLine){status.textContent='Hors connexion : aucun transfert démarré.';return;}
  if(!confirm('Envoyer uniquement cette version compressée et privée ?'))return;
  s.working=true;update();status.textContent='Envoi…';
  let result='';
  try{const x=await Auth.media('upload_av',ready.blob,n=>{if(s.alive){status.textContent=n===100?'Envoi navigateur terminé · traitement serveur (format, stockage, contrôle)…':'Envoi '+n+' %';transfer.update('Transfert',0,1,n===100?99:n,status.textContent,n===100)}});if(x.state!=='ready'||!x.id)throw Error('MEDIA_NETWORK');result=x.duplicate?'Déjà enregistré.':'Média enregistré.';if(s.alive){transfer.update('Transfert',1,1,0,result);if(x.state==='ready')clear();}}
  catch(e){result=msg(e)+(e.stage?" · "+e.stage:"");if(s.alive)transfer.fail(result);}
  finally{s.working=false;update();if(s.alive){await load();status.textContent=result;}}
 }
 function draw(){
  gallery.replaceChildren();if(!items.length){gallery.append(create('p','','Aucun média enregistré.'));return;}
  for(const x of items.slice(page*12,page*12+12)){
   const card=create('article','media-panel');card.append(create('strong','',x.kind==='video'?'Vidéo '+x.width+' × '+x.height:'Message audio'),create('p','',formatBytes(x.bytes)+' · ~'+Math.ceil(x.duration_ms/1000)+' s · '+new Date(x.created_at).toLocaleDateString('fr-FR')));
   if(x.state==='ready')card.append(btn('Lire',async()=>{try{const d=await Auth.media('read_av',{id:x.id});if(!s.alive||!card.isConnected)return;card.querySelector('.media-player')?.remove();const player=create(x.kind==='video'?'video':'audio','media-player');player.controls=true;player.preload='metadata';player.src=d.url;player.referrerPolicy='no-referrer';card.append(player);}catch(e){status.textContent=msg(e);}}));
   else card.append(create('p','','Transfert non confirmé — espace réservé.'));gallery.append(card);
  }
  if(page>0)gallery.append(btn('Précédent',()=>{page--;draw();}));if((page+1)*12<items.length)gallery.append(btn('Suivant',()=>{page++;draw();}));
 }
 async function load(){if(!s.alive||s.working)return;s.working=true;update();try{const x=await Auth.media('list_av');if(!s.alive)return;enabled=x.enabled;limits={video:x.video_limit,audio:x.audio_limit};items=x.photos||[];page=0;draw();info.textContent=formatBytes(x.used)+' comptabilisés / '+formatBytes(x.ceiling??9000000000)+' · vidéo '+formatBytes(limits.video)+' max. · audio '+formatBytes(limits.audio)+' max.';status.textContent=enabled?'Transferts autorisés.':'Transferts suspendus.';
  }catch(e){if(s.alive){enabled=false;status.textContent=msg(e);gallery.replaceChildren();}}finally{s.working=false;update();}}
 void load();
}
