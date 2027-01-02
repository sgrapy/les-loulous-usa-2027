import {videoPurgePanel} from './video-purge.js?v=0.9.11';
import {batchProgress} from './progress.js?v=0.9.11';
import {purgePanel} from './purge.js?v=0.9.11';
import {family} from './family.js?v=0.9.11';
import {locationOf,saveAuto} from '../media/photo-geo.js?v=0.9.11';
import {storage} from './storage.js?v=0.9.11';
import {inspect} from './exif.js?v=0.9.11';
import {records,memories} from './memories.js?v=0.9.11';
import {renderRetouch} from './retouch-ui.js?v=0.9.11';
import {renderAlbums} from './albums-ui.js?v=0.9.11';
import {renderAV} from './av-ui.js?v=0.9.11';
import {Auth} from '../../services/auth.js?v=0.9.11';
import {profile} from '../../core/session.js?v=0.9.11';
import {create} from '../../utils/dom.js?v=0.9.11';
import {compressPhoto,packet,formatBytes,LIMITS,eligible} from './compression.js?v=0.9.11';
let scope=null;
const descriptions={
 MEDIA_PAUSED:'Les transferts sont suspendus ou non initialisés.',MEDIA_EXCLUSIVE_REQUIRED:'Configuration du stockage exclusif non validée.',MEDIA_QUOTA:'Plafond global, individuel ou par type atteint.',
 MEDIA_JPEG_INVALID:'JPEG non conforme au format sécurisé.',MEDIA_NETWORK:'Réseau interrompu ou réponse inconnue. Actualise avant de réessayer.',MEDIA_INTEGRITY:'Intégrité non confirmée. Réservation conservée.',
 MEDIA_PENDING_LIMIT:'Trop de transferts non confirmés. Contacte le super-admin.',MEDIA_PROVIDER:'Backblaze inaccessible ou erreur de configuration.',MEDIA_DATABASE:'Erreur serveur SQL.',
 MEDIA_DECODE:'Format non décodable par cet appareil. Convertis localement en JPEG.',MEDIA_FORMAT:'Format non compatible ou fichier supérieur à 35 Mio.',MEDIA_DIMENSIONS:'Dimensions trop importantes.',MEDIA_COMPRESS:'Compression insuffisante.',
 MEDIA_BUCKET_NOT_PRIVATE:'Confidentialité du bucket non validée.',MEDIA_MULTIPART_PENDING:'Transfert multipartie incomplet détecté.',MEDIA_ALREADY_INITIALIZED:'Inventaire déjà initialisé.',ACCESS_DENIED:'Accès refusé.',
 MEDIA_INVENTORY:'Inventaire incomplet, activation refusée.',MEDIA_CONFIG:'Configuration des secrets ou du bucket incohérente.'
};
const message=e=>descriptions[e?.code||e?.message]||'Opération non confirmée. Vérifie le journal Supabase.';
function button(label,fn,outline=false){const b=create('button',outline?'btn outline':'btn',label);b.type='button';b.onclick=fn;return b;}
function objectURL(s,blob){const url=URL.createObjectURL(blob);s.urls.add(url);return url;}
function clearURL(s,url){if(url&&s.urls.delete(url))URL.revokeObjectURL(url);}
export function disposeMedia(){if(scope){scope.alive=false;scope.cancel?.();window.removeEventListener('beforeunload',scope.unload);for(const url of scope.urls)URL.revokeObjectURL(url);scope.urls.clear();scope=null;}}
export function mayLeaveMedia(){return !scope?.dirty&&!scope?.working&&!scope?.queue?.some(x=>x.state==='prepared')||confirm('Les retouches ou médias préparés non enregistrés seront perdus de cette page. Un transfert déjà commencé peut aboutir. Quitter ?');}
function context(){disposeMedia();scope={alive:true,working:false,queue:[],urls:new Set()};const s=scope;s.unload=e=>{if(s.dirty||s.working||s.queue.some(x=>x.state==='prepared')){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',s.unload);return scope;}
function quota(box,used,cap=9000000000){const p=create('progress','media-quota');p.max=cap||1;p.value=Math.min(p.max,used);const percent=cap?used/cap*100:100;box.replaceChildren(create('strong','',formatBytes(used)+' comptabilisés / '+formatBytes(cap)+' utilisables'),p,create('p','',percent>=100?'Plafond atteint.':percent>=90?'Alerte 90 %':percent>=75?'Alerte 75 %':percent>=50?'Alerte 50 %':'1 Go de réserve protégé.'));}

export function renderMedia(box,mode,tab='photo',initialId=null){
 const s=context();box.append(create('h2','',mode==='admin'?'Stockage et autorisations médias':tab==='memories'?'Carte des souvenirs':tab==='av'?'Mes vidéos et audios privés':tab==='albums'?'Albums et collections':tab==='retouch'?'Studio de retouche':'Mes photos privées'));
 if(mode==='visitor'){box.append(create('p','','Retrouve les photos partagées avec toi dans le journal de bord.'));return;}
 if(mode!=='admin'){
  const tabs=create('div','media-controls');
  for(const [id,label] of [['photo','Photos'],['av','Vidéos et audio'],['albums','Albums et collections'],['retouch','Retouche photo'],['memories','Carte des souvenirs'],['family','Votes famille']]){const b=button(label,()=>{if(id===tab||!mayLeaveMedia())return;box.replaceChildren();renderMedia(box,mode,id);},tab!==id);b.setAttribute('aria-pressed',String(tab===id));tabs.append(b);}
  box.append(tabs);if(tab==='family'){void family(box,s);return;}if(tab==='memories'){void memories(box,s,profile,initialId);return;}if(tab==='av'){renderAV(box,s);return;}if(tab==='albums'){renderAlbums(box,s,id=>{if(!mayLeaveMedia())return;box.replaceChildren();renderMedia(box,mode,'retouch',id);});return;}if(tab==='retouch'){renderRetouch(box,s,initialId);return;}
 }
 const status=create('p','media-status');status.setAttribute('role','status');
 const meter=create('div','media-panel');box.append(status,meter);
 if(mode==='admin'){
  if(profile?.role!=='super_admin'){status.textContent='Réservé au super-administrateur.';return;}
  const controls=create('div','media-controls'),members=create('div','media-panel');const dashboard=create('div');box.append(controls,dashboard,members);
  purgePanel(box,s,load);
  videoPurgePanel(box,s,load);
  async function load(action='admin',data={}){
   if(s.working)return;s.working=true;controls.replaceChildren();members.replaceChildren();status.textContent='Contrôle serveur…';
   try{
    const x=await Auth.media(action,data);if(!s.alive)return;storage(dashboard,s,x.members||[],()=>load());quota(meter,x.used,x.ceiling);
    status.textContent=x.initialized?(x.paused?'Transferts suspendus.':'Transferts activés.'):'Non initialisé : aucun transfert possible.';
    members.append(create('p','',x.uncertain+' transfert(s) en cours ou non confirmés, toujours comptabilisés.'));
    if(!x.initialized)controls.append(button('Inventorier et activer',()=>{if(confirm('As-tu bloqué toutes les autres écritures vers ce bucket, révoqué les anciennes clés si nécessaire, vérifié l’absence de transfert multipartie et configuré les plafonds Backblaze ?'))void load('init');}));
    else controls.append(button(x.paused?'Réactiver':'Suspendre les transferts',()=>void load(x.paused?'resume':'pause')));
    const video=create('input','');video.type='number';video.min='100000';video.max='6000000';video.step='1';video.value=String(x.video_limit);
    const audio=create('input','');audio.type='number';audio.min='10000';audio.max='1000000';audio.step='1';audio.value=String(x.audio_limit);
    const vl=create('label','');vl.append(create('span','','Vidéo : maximum en octets'),video);const al=create('label','');al.append(create('span','','Audio : maximum en octets'),audio);
    controls.append(vl,al,button('Enregistrer les limites',()=>{if(!video.checkValidity()||!audio.checkValidity())return;void load('limits',{video_limit:Number(video.value),audio_limit:Number(audio.value)});},true));
    for(const m of x.members||[]){const row=create('div','media-row');row.append(create('span','',m.name+' · '+m.role),button(m.denied?'Autoriser':'Bloquer',()=>void load(m.denied?'allow':'deny',{member:m.id}),true));members.append(row);}
   }catch(e){if(s.alive){status.textContent=message(e);controls.append(button('Actualiser',()=>void load(),true));}}finally{s.working=false;}
  }void load();return;
 }
 box.append(create('p','','JPEG optimisé (2560 px max., qualité initiale 85 %) + miniature. Les fichiers originaux ne sont pas envoyés. Les photos restent personnelles.'));
 const picker=create('input','');picker.type='file';picker.multiple=true;picker.accept='image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';
 const chooser=create('label','media-panel');chooser.append(create('strong','','Sélectionner jusqu’à 20 photos'),picker);
 const queue=create('div','media-queue'),controls=create('div','media-controls'),gallery=create('div','media-grid');
 const title=create('h3','','Photothèque privée');
 let page=0,photos=[],enabled=false;
 const sendButton=button('Envoyer les photos préparées',send),refresh=button('Actualiser la photothèque',()=>void load(),true);
 const transfer=batchProgress();controls.append(sendButton,refresh);box.append(chooser,transfer.box,queue,controls,title,gallery);
 function update(){
  if(!s.alive)return;picker.disabled=s.working||!enabled;sendButton.disabled=s.working||!enabled||!s.queue.some(x=>x.state==='prepared');refresh.disabled=s.working;
  queue.replaceChildren();
  for(const x of s.queue){const row=create('div','media-row');if(x.url){const img=create('img','media-preview');img.src=x.url;img.alt='Aperçu compressé';row.append(img);}
   const info=create('div','media-info');info.append(create('strong','',x.name),create('span','',x.detail||x.state));row.append(info);
   if(x.state==='prepared'&&!s.working)row.append(button('Retirer',()=>{s.queue=s.queue.filter(y=>y!==x);clearURL(s,x.url);update();},true));queue.append(row);}
 }
 async function load(){
  if(!s.alive||s.working)return;s.working=true;update();status.textContent='Chargement…';
  try{const x=await Auth.media('list');if(!s.alive)return;enabled=x.enabled;quota(meter,x.used,x.ceiling);photos=x.photos||[];page=0;draw();
   status.textContent=enabled?'Transferts autorisés.':'Transferts suspendus. Les photos déjà enregistrées restent consultables.';
  }catch(e){if(s.alive){enabled=false;status.textContent=message(e);gallery.replaceChildren();}}finally{s.working=false;update();}
 }
 function draw(){
  gallery.replaceChildren();
  if(!photos.length){gallery.append(create('p','','Aucune photo enregistrée.'));return;}
  for(const p of photos.slice(page*12,page*12+12)){
   const card=create('article','media-panel');const preview=create('div','media-picture');
   card.append(preview,create('strong','',p.width+' × '+p.height+' px'),create('p','',formatBytes(p.bytes+p.thumb_bytes)+' · '+new Date(p.created_at).toLocaleDateString('fr-FR')));
   if(p.state==='ready'){
    const loadPreview=button('Afficher',async()=>{loadPreview.disabled=true;try{const d=await Auth.media('read',{id:p.id,thumbnail:true});if(!s.alive||!card.isConnected)return;const img=create('img','');img.alt='Miniature privée';img.referrerPolicy='no-referrer';img.src=d.url;img.onerror=()=>{preview.replaceChildren(loadPreview);loadPreview.disabled=false;};preview.replaceChildren(img);}catch(e){if(s.alive){status.textContent=message(e);loadPreview.disabled=false;}}},true);
    preview.append(loadPreview);card.append(button('Voir sur la carte',()=>{if(!mayLeaveMedia())return;box.replaceChildren();renderMedia(box,mode,'memories',p.id);},true));card.append(button('Retoucher',()=>{if(!mayLeaveMedia())return;box.replaceChildren();renderMedia(box,mode,'retouch',p.id);},true));card.append(button('Consulter le JPEG',async()=>{try{const d=await Auth.media('read',{id:p.id});if(!s.alive||!card.isConnected)return;const link=create('a','btn outline','Ouvrir (lien valable 15 min)');link.href=d.url;link.target='_blank';link.rel='noopener noreferrer';card.querySelector('.media-signed')?.remove();link.classList.add('media-signed');card.append(link);}catch(e){if(s.alive)status.textContent=message(e);}},true));
   }else card.append(create('p','','Transfert non confirmé · espace réservé.'));
   gallery.append(card);
  }
  if(page>0)gallery.append(button('Précédent',()=>{page--;draw();},true));
  if((page+1)*12<photos.length)gallery.append(button('Suivant',()=>{page++;draw();},true));
 }
 picker.onchange=async()=>{
  if(s.working||!enabled)return;
  const files=Array.from(picker.files||[]);picker.value='';if(!files.length)return;
  if(files.length+s.queue.filter(x=>x.state==='prepared').length>20){status.textContent='Sélection maximale de 20 photos préparées.';return;}
  for(const x of s.queue)if(x.state!=='prepared')clearURL(s,x.url);s.queue=s.queue.filter(x=>x.state==='prepared');s.working=true;update();
  for(const [i,f] of files.entries()){
   if(!s.alive)break;const x={name:f.name,state:'compressing',detail:'Compression locale…'};s.queue.push(x);update();
   try{
    if(!eligible(f))throw Error('MEDIA_FORMAT');transfer.update('Préparation',i,files.length,0,f.name+' · Lecture des métadonnées',true);x.meta=await inspect(f);const c=await compressPhoto(f,(phase,n)=>{if(s.alive){transfer.update('Préparation',i,files.length,n,f.name+' · '+phase);}});if(!s.alive)break;
    if(s.queue.some(y=>y!==x&&y.state==='prepared'&&y.digest===c.digest)){x.state='duplicate';x.detail='Doublon exact de la version compressée.';continue;}
    Object.assign(x,c,{state:'prepared',url:objectURL(s,c.thumb),detail:formatBytes(f.size)+' → '+formatBytes(c.main.size+c.thumb.size)+' (miniature incluse)'});
   }catch(e){x.state='error';x.detail=message(e);}finally{if(s.alive)transfer.update('Préparation',i+1,files.length,0,x.state==='prepared'?'Photo prête':x.detail);update();}
  }
  s.working=false;update();if(s.alive)status.textContent='Vérifie les aperçus avant d’envoyer.';
 };
 async function send(){
  if(s.working||!enabled)return;if(!navigator.onLine){status.textContent='Hors connexion : aucun transfert lancé.';return;}
  const rows=s.queue.filter(x=>x.state==='prepared');if(!rows.length||!confirm('Envoyer '+rows.length+' photo(s) compressée(s), en privé ?'))return;
  s.working=true;update();
  for(const [i,x] of rows.entries()){
   if(!s.alive||!navigator.onLine)break;
   x.state='sending';transfer.update('Transfert',i,rows.length,0,x.name+' · Envoi…');x.detail='Envoi vers le serveur…';update();
   try{const data=await packet(x.main,x.thumb);if(!s.alive)break;
    const r=await Auth.media('upload',data,n=>{x.detail=n===100?'Envoi navigateur terminé · traitement serveur (format, stockage, contrôle)…':'Envoi '+n+' %';if(s.alive)transfer.update('Transfert',i,rows.length,n===100?99:n,x.name+' · '+x.detail,n===100);});
    x.state=r.state==='ready'?'done':'uncertain';x.detail=r.duplicate?(r.state==='ready'?'Déjà enregistrée.':'Doublon non confirmé, espace réservé.'):'Envoi confirmé.';
    if(s.alive&&profile&&r.id&&r.state==='ready'){
     const loc=locationOf(x.meta);
     if(loc)try{const result=await saveAuto(r.id,loc);if(s.alive)records(profile).set(r.id,{...result.record,meta:x.meta});x.detail+=' · GPS privé enregistré'}catch{x.detail+=' · GPS non enregistré, réessaie avec le fichier source.'}
     else x.detail+=' · Aucun GPS EXIF';
    }
    if(r.state!=='ready'&&!r.duplicate)x.detail='Réponse non confirmée.';
   }catch(e){x.state='error';x.detail=message(e)+(e.stage?' · '+e.stage:'');}
   finally{clearURL(s,x.url);x.url=null;x.main=x.thumb=null;if(s.alive)transfer.update('Transfert',i+1,rows.length,0,x.name+' · '+x.detail);update();}
  }
  s.working=false;update();if(s.alive)await load();
 }
 void load();
}
