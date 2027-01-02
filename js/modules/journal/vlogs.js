import {vlogPlayer} from './vlog-player.js?v=0.9.12';
import {publicationLabel} from './model.js?v=0.9.12';
import {vlogDiscussion} from './vlog-social.js?v=0.9.12';
import {Auth} from '../../services/auth.js?v=0.9.12';
import {create as el} from '../../utils/dom.js?v=0.9.12';
import {profile} from '../../core/session.js?v=0.9.12';
import {prepareClip,AV_LIMITS,startAudio,MAX_VLOG_SOURCE_BYTES,validAVSource} from '../media/av.js?v=0.9.12';
import {batchProgress} from '../media/progress.js?v=0.9.12';
import {vlogSegments,MAX_CLIPS} from './vlog-model.js?v=0.9.12';
const rpc=(p_action,p_data={})=>Auth.rpc('loulous_vlogs_v2',{p_action,p_data});
const button=(text,fn)=>{const b=el('button','btn outline',text);b.type='button';b.onclick=fn;return b};
const field=(name,input)=>{const w=el('label','media-panel');w.append(el('strong','',name),input);return w};
const input=(type)=>{const b=el('input');b.type=type;return b};
const fmt=ms=>{const s=Math.ceil(ms/1000);return Math.floor(s/60)+' min '+String(s%60).padStart(2,'0')+' s'};
let active=null;
export function mayLeaveVlogs(){return !active?.busy&&!active?.dirty||confirm('Quitter le vlog ? Les clips déjà transférés restent dans la photothèque privée. Les modifications non enregistrées seront perdues.')}
export function disposeVlogs(){active?.controller?.abort();active?.players?.forEach(p=>p.dispose());active=null}
function sourceDuration(file,signal){return new Promise((resolve,reject)=>{
 const video=document.createElement('video'),url=URL.createObjectURL(file);let timer,finished=false;
 const end=(error)=>{if(finished)return;finished=true;video.onloadedmetadata=video.onerror=null;clearTimeout(timer);signal?.removeEventListener('abort',cancel);const d=video.duration;video.removeAttribute('src');video.load();URL.revokeObjectURL(url);error?reject(error):resolve(d)};
 const cancel=()=>end(Error('MEDIA_CANCELLED'));if(signal?.aborted){cancel();return}video.preload='metadata';video.onloadedmetadata=()=>end();video.onerror=()=>end(Error('MEDIA_FORMAT'));signal?.addEventListener('abort',cancel,{once:true});timer=setTimeout(()=>end(Error('MEDIA_FORMAT')),45000);video.src=url;
})}
export function renderVlogs(box,editor=false,context={},openModule=()=>{}){
 disposeVlogs();const s={owner:profile?.id,busy:false,dirty:false,controller:null,players:[]};active=s;
 const root=el('section','vlog-section'),status=el('p','media-status'),list=el('div','vlog-list'),form=el('section','media-panel');status.setAttribute('role','status');
 const live=()=>active===s&&root.isConnected&&profile?.id===s.owner&&Auth.active;
 root.append(el('h2','','Les vlogs de Mathilde'),el('p','','Les aventures en vidéo, racontées par les voyageurs.'),status,form,list);box.append(root);
 let current=null,selected=[],library=[],policy=null,coverId=null,covers=[],coverSeq=0,page=0,batch=null;
 const title=input('text');title.maxLength=120;const description=el('textarea');description.maxLength=2000;
 const date=input('date');date.value=new Date().toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'});if(!date.value)date.value=new Date().toISOString().slice(0,10);
 const audience=el('select');for(const [v,t] of [['private','Brouillon privé'],['members','Membres connectés'],['travelers','Voyageurs uniquement']]){const o=el('option','',t);o.value=v;audience.append(o)}
 const file=input('file');file.accept='video/*';file.multiple=true;
 const quality=el('select');for(const q of ['1080','720']){const o=el('option','',q+'p');o.value=q;quality.append(o)}
 const coverPicker=el('select'),coverPreview=el('div','vlog-cover'),coverStatus=el('p','hint');
 const planInfo=el('p','hint');planInfo.setAttribute('role','status');const fileInfo=el('p','hint','Aucune vidéo sélectionnée · 8 Gio maximum par fichier source.');const progress=batchProgress(),chosen=el('div','vlog-clips'),picker=el('select'),editorFields=el('fieldset','vlog-editor');form.hidden=true;
 const setBusy=b=>{s.busy=b;editorFields.disabled=b;cancel.disabled=!b};
 const mark=()=>{s.dirty=true};for(const x of [title,description,date,audience])x.oninput=mark;
 const change=()=>{mark();drawClips()};
 function drawClips(){
 chosen.replaceChildren();selected.forEach((v,i)=>{const row=el('div','vlog-clip');row.append(el('span','',String(i+1)+'. '+(v.label||'Clip vidéo')+' · '+fmt(v.duration_ms||0)),button('↑',()=>{if(i>0){[selected[i-1],selected[i]]=[selected[i],selected[i-1]];change()}}),button('↓',()=>{if(i<selected.length-1){[selected[i+1],selected[i]]=[selected[i],selected[i+1]];change()}}),button('Retirer',()=>{selected.splice(i,1);change()}));chosen.append(row)});
 if(!selected.length)chosen.append(el('p','','Aucun clip sélectionné.'));else chosen.prepend(el('strong','',selected.length+' / '+MAX_CLIPS+' clips · '+fmt(selected.reduce((n,x)=>n+(x.duration_ms||0),0))));
 }
 async function previewCover(){
 const stamp=++coverSeq;coverPreview.replaceChildren();coverStatus.textContent='';if(!coverId)return;
 try{const d=await Auth.media('read',{id:coverId,thumbnail:true});if(!live()||stamp!==coverSeq)return;const img=el('img');img.alt='Aperçu de la couverture privée';img.referrerPolicy='no-referrer';img.src=d.url;coverPreview.append(img)}catch{if(live()&&stamp===coverSeq)coverStatus.textContent='Miniature indisponible.'}
 }
 function drawCoverPicker(){coverPicker.replaceChildren();const blank=el('option','','Automatique : première image de la vidéo');blank.value='';coverPicker.append(blank);for(const x of covers){const o=el('option','',new Date(x.created_at).toLocaleString('fr-FR')+' · '+x.width+' × '+x.height);o.value=x.id;coverPicker.append(o)}if(coverId&&!covers.some(x=>x.id===coverId)){const o=el('option','','Couverture actuelle');o.value=coverId;coverPicker.append(o)}coverPicker.value=coverId||'';void previewCover()}
 coverPicker.onchange=()=>{coverId=coverPicker.value||null;mark();void previewCover()};
 async function refreshLibrary(){
 const [av,photos]=await Promise.all([Auth.media('list_av'),Auth.media('list').catch(()=>null)]);policy=av;if(!live())return;library=(policy.photos||[]).filter(x=>x.kind==='video'&&x.state==='ready');picker.replaceChildren();for(const x of library){const o=el('option','',new Date(x.created_at).toLocaleString('fr-FR')+' · '+fmt(x.duration_ms)+' · '+Math.round(x.bytes/1024)+' Ko');o.value=x.id;picker.append(o)}
 covers=(photos?.photos||[]).filter(x=>x.state==='ready'&&(!x.kind||x.kind==='photo'));drawCoverPicker();
 }
 const add=button('Ajouter ce clip',()=>{const x=library.find(v=>v.id===picker.value);if(x&&selected.length<MAX_CLIPS&&!selected.some(v=>v.id===x.id)){selected.push(x);change()}});
 const cancel=button('Mettre en pause après le transfert en cours',()=>s.controller?.abort());cancel.disabled=true;
 const compress=button('Compresser et transférer',async()=>{
 if(s.busy)return;
 const report=t=>{status.textContent=t;progress.fail(t)};
 if(!batch&&!file.files?.length){report('Sélectionne d’abord une vidéo ou ajoute un clip privé existant.');return}
 if(!navigator.onLine){report('Connexion nécessaire.');return}
 
 const sources=[...file.files];if(!batch&&(sources.length>MAX_CLIPS||sources.some(f=>!validAVSource(f,'video',MAX_VLOG_SOURCE_BYTES)))){report('20 fichiers au maximum, 8 Gio maximum par fichier source. Précompresse les gros fichiers sur ton appareil.');return}
 setBusy(true);s.controller=new AbortController();const signal=s.controller.signal;let wake,audio,wakeFinished=false;
 progress.update('Initialisation',0,1,0,'Démarrage de l’encodeur local…',true);
 try{
 audio=startAudio(signal);
 await audio.ready;
 if(signal.aborted||!live())throw Error('MEDIA_CANCELLED');
 // Best effort: the OS/browser may refuse wake lock. Background compression is still unsafe.
 try{navigator.wakeLock?.request('screen').then(lock=>{if(wakeFinished||!live())void lock.release().catch(()=>{});else wake=lock}).catch(()=>{})}catch{}
 progress.update('Vérification',0,1,0,'Vérification des droits et du quota…',true);
 await refreshLibrary();if(!live())return;if(!policy?.enabled)throw Error('MEDIA_PAUSED');
 if(!batch){
  const work=[];for(const f of sources){progress.update('Analyse vidéo',0,sources.length,0,'Lecture de la durée : '+f.name,true);const dur=await sourceDuration(f,signal);for(const seg of vlogSegments(dur,MAX_CLIPS-selected.length-work.length))work.push({f,...seg})}
  batch={work,next:0,prepared:null};mark();
  planInfo.textContent='Découpage automatique : '+work.length+' clips · '+fmt(work.reduce((total,x)=>total+x.duration*1000,0))+' au total · lecture enchaînée. Le fichier original reste sur ton appareil.';
 }
 if(batch.work.length-batch.next>MAX_CLIPS-selected.length)throw Error('VLOG_DURATION');
 for(;batch.next<batch.work.length;){
  const i=batch.next,w=batch.work[i],total=batch.work.length;
  if(signal.aborted||!live())throw Error('MEDIA_CANCELLED');
  if(document.hidden)throw Error('MEDIA_BACKGROUND');
  if(!batch.prepared){
   progress.update('Compression',i,total,0,w.f.name+' · clip '+(i+1)+' / '+total+' · '+fmt(w.start*1000)+' → '+fmt((w.start+w.duration)*1000));
   batch.prepared=await prepareClip(w.f,'video',{...w,signal,audio,inputLimit:MAX_VLOG_SOURCE_BYTES,limit:policy.video_limit||AV_LIMITS.video,quality:Number(quality.value),progress:n=>{if(live())progress.update('Compression',i,total,n,w.f.name+' · '+n+' %')}});
  }
  if(signal.aborted||!live())throw Error('MEDIA_CANCELLED');
  const v=batch.prepared;
  progress.update('Transfert',i,total,0,'Clip '+(i+1)+' · envoi');
  const r=await Auth.media('upload_av',v.blob,n=>{if(live())progress.update('Transfert',i,total,n===100?99:n,n===100?'Envoi navigateur terminé · traitement serveur (format, stockage, contrôle)…':'Clip '+(i+1)+' · '+n+' %',n===100)});
  if(!live())return;if(r.state!=='ready'||!r.id)throw Error('MEDIA_NETWORK');
  if(!selected.some(x=>x.id===r.id)){selected.push({id:r.id,duration_ms:Math.round(v.duration*1000),label:w.f.name});change()}
  batch.next++;batch.prepared=null;progress.update('Préparation et transfert',batch.next,total,0,'Clip confirmé par le serveur');
 }
 batch=null;file.value='';fileInfo.textContent='Aucune vidéo sélectionnée';compress.textContent='Compresser et transférer';status.textContent='Clips prêts. Enregistre le vlog ou publie-le après vérification.';await refreshLibrary();
 }catch(e){if(live()){
  const hint=batch?' · '+batch.next+' / '+batch.work.length+' clips confirmés. Reprends sans recommencer les clips confirmés tant que cette page reste ouverte.':'';
  status.textContent=(e.message==='MEDIA_BACKGROUND'?'Compression mise en pause : garde cet onglet visible et l’écran allumé.':e.message==='MEDIA_CANCELLED'?'Préparation mise en pause.':e.message==='MEDIA_AUDIO_START'?'L’encodeur audio ne démarre pas. Réessaie dans Chrome ou Edge, onglet visible.':e.message==='VLOG_DURATION'?'Durée trop longue : 20 clips de 29,5 s maximum (environ 9 min 50).':'Préparation interrompue ('+e.message+(e.stage?' · '+e.stage:'')+').')+hint;
  progress.fail(status.textContent);
  compress.textContent=batch?'Reprendre les clips restants':'Compresser et transférer';
 }}
 finally{wakeFinished=true;try{await wake?.release()}catch{}try{await audio?.close()}catch{}if(live()){s.controller=null;setBusy(false);drawClips()}}
 });
 function clearBatch(){batch=null;compress.textContent='Compresser et transférer';progress.clear();}
 file.onchange=()=>{clearBatch();planInfo.textContent='';mark();const files=[...file.files];fileInfo.textContent=files.length?files.map(f=>f.name+' · '+(f.size/1048576).toFixed(1)+' Mio').join(' / ')+(files.some(f=>!validAVSource(f,'video',MAX_VLOG_SOURCE_BYTES))?' — fichier trop volumineux (8 Gio maximum).':''):'Aucune vidéo sélectionnée · 8 Gio maximum par fichier source.'};
 const save=button('Enregistrer / publier',async()=>{
 if(batch&&!confirm('Il reste des clips non transférés. Enregistrer seulement ceux déjà confirmés ?'))return;
 if(!title.value.trim()||!date.value||!selected.length){status.textContent='Titre, date et vidéo nécessaires.';return}
 if(audience.value!=='private'&&!confirm('Publier ce vlog pour les membres choisis ? Les clips et la miniature de couverture choisie seront visibles par ce public.'))return;
 setBusy(true);try{const result=await rpc('save',{id:current?.id||null,revision:current?.revision||0,title:title.value.trim(),description:description.value,filmed_on:date.value,clips:selected.map(x=>x.id),cover:coverId,audience:audience.value});if(!live())return;current={id:result.id,revision:result.revision};clearBatch();planInfo.textContent='';file.value='';fileInfo.textContent='Aucune vidéo sélectionnée';s.dirty=false;status.textContent=audience.value==='private'?'Brouillon enregistré.':'Vlog publié.';await load()}catch(e){if(live())status.textContent='Enregistrement refusé ou non confirmé. '+e.message}finally{if(live())setBusy(false)}
 });
 const reset=button('Nouveau vlog',()=>{if(s.dirty&&!confirm('Effacer les modifications non enregistrées ?'))return;current=null;selected=[];coverId=null;clearBatch();planInfo.textContent='';file.value='';fileInfo.textContent='Aucune vidéo sélectionnée';drawCoverPicker();title.value=description.value='';audience.value='private';s.dirty=false;progress.clear();drawClips()});
 editorFields.append(field('Titre',title),field('Date',date),field('Description facultative',description),field('Importer une vidéo longue ou plusieurs extraits',file),fileInfo,field('Résolution',quality),el('p','hint','Une longue vidéo est automatiquement divisée en clips de 29,5 s maximum (20 clips / 9 min 50 par vlog). En cliquant sur Compresser et transférer, seules les versions optimisées privées seront envoyées. Utilise de préférence le Wi-Fi. Pendant la compression, garde cet onglet visible. La durée de préparation dépend de la durée de la vidéo ; les clips confirmés ne sont pas retraités lors d’une reprise sur cette page.'),compress,planInfo,progress.box,field('Ou réutiliser un clip vidéo privé',picker),add,chosen,field('Miniature : automatique ou photo choisie (partagée avec le vlog)',coverPicker),coverPreview,coverStatus,field('Visibilité',audience),save,reset);form.append(el('h3','','Créer ou modifier un vlog'),editorFields,cancel);drawClips();
 function drawEpisode(e){
 const card=el('article','media-panel vlog-card');
 list.append(card);
 card.append(el('h3','vlog-title',e.title),el('p','journal-meta',[e.author,'Filmée le '+e.filmed_on.split('-').reverse().join('/'),fmt(e.duration_ms),e.mine&&editor?e.audience:''].filter(Boolean).join(' · ')));
 s.players.push(vlogPlayer(card,e,live));
 if(e.published_at)card.append(el('p','journal-meta','Publié le '+publicationLabel(e.published_at,e.filmed_on)));
 if(e.description)card.append(el('p','vlog-description',e.description));
 if(!editor)card.append(button('Voir cette journée dans le carnet',()=>openModule('journal',true,{date:e.filmed_on})));
 if(e.audience!=='private')vlogDiscussion(card,e.id,live);
 if(editor&&e.mine){
 card.append(button('Modifier',()=>{if(s.busy||s.dirty&&!confirm('Remplacer la saisie non enregistrée ?'))return;clearBatch();planInfo.textContent='';file.value='';fileInfo.textContent='Aucune vidéo sélectionnée';current=e;title.value=e.title;description.value=e.description;date.value=e.filmed_on;audience.value=e.audience;coverId=e.cover||null;drawCoverPicker();selected=e.clips.map(id=>library.find(x=>x.id===id)||{id});s.dirty=false;drawClips();form.scrollIntoView({block:'start'})}));
 if(e.audience!=='private')card.append(button('Retirer le partage',async()=>{if(s.busy||!confirm('Retirer la diffusion de ce vlog ?'))return;try{await rpc('withdraw',{id:e.id,revision:e.revision});if(live())await load()}catch{if(live())status.textContent='Retrait non confirmé.'}}));
 }if(context.episode===e.id){card.tabIndex=-1;card.focus({preventScroll:true});card.scrollIntoView({block:'start'})}
 }
 async function load(){try{const data=await rpc('list',{visitor:!editor});if(!live())return;s.players.forEach(p=>p.dispose());s.players=[];list.replaceChildren();if(!data.episodes.length)list.append(el('p','','Aucun vlog à afficher.'));const episodes=data.episodes||[];if(context.episode&&page===0){const ix=episodes.findIndex(e=>e.id===context.episode);if(ix>=0)page=Math.floor(ix/12)}page=Math.min(page,Math.max(0,Math.ceil(episodes.length/12)-1));for(const e of episodes.slice(page*12,page*12+12))drawEpisode(e);if(page>0)list.append(button('Page précédente',()=>{page--;context={...context,episode:null};void load()}));if((page+1)*12<episodes.length)list.append(button('Page suivante',()=>{page++;context={...context,episode:null};void load()}));if(editor&&data.editor){form.hidden=false;await refreshLibrary()}}catch{if(live())status.textContent='Rubrique indisponible ou accès non autorisé.'}}
 void load();
}
