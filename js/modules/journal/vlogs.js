import {vlogCover} from './vlog-cover.js?v=0.8.28';
import {vlogDiscussion} from './vlog-social.js?v=0.8.28';
import {Auth} from '../../services/auth.js?v=0.8.28';
import {create as el} from '../../utils/dom.js?v=0.8.28';
import {profile} from '../../core/session.js?v=0.8.28';
import {prepareClip,AV_LIMITS} from '../media/av.js?v=0.8.28';
import {batchProgress} from '../media/progress.js?v=0.8.28';
import {vlogSegments,MAX_CLIPS} from './vlog-model.js?v=0.8.28';
const rpc=(p_action,p_data={})=>Auth.rpc('loulous_vlogs_v2',{p_action,p_data});
const button=(text,fn)=>{const b=el('button','btn outline',text);b.type='button';b.onclick=fn;return b};
const field=(name,input)=>{const w=el('label','media-panel');w.append(el('strong','',name),input);return w};
const input=(type)=>{const b=el('input');b.type=type;return b};
const fmt=ms=>{const s=Math.ceil(ms/1000);return Math.floor(s/60)+' min '+String(s%60).padStart(2,'0')+' s'};
let active=null;
export function mayLeaveVlogs(){return !active?.busy&&!active?.dirty||confirm('Quitter le vlog ? Les clips déjà transférés restent dans la photothèque privée. Les modifications non enregistrées seront perdues.')}
export function disposeVlogs(){active?.controller?.abort();active=null}
function sourceDuration(file,signal){return new Promise((resolve,reject)=>{
 const video=document.createElement('video'),url=URL.createObjectURL(file);let timer,finished=false;
 const end=(error)=>{if(finished)return;finished=true;video.onloadedmetadata=video.onerror=null;clearTimeout(timer);signal?.removeEventListener('abort',cancel);const d=video.duration;video.removeAttribute('src');video.load();URL.revokeObjectURL(url);error?reject(error):resolve(d)};
 const cancel=()=>end(Error('MEDIA_CANCELLED'));video.preload='metadata';video.onloadedmetadata=()=>end();video.onerror=()=>end(Error('MEDIA_FORMAT'));signal?.addEventListener('abort',cancel,{once:true});timer=setTimeout(()=>end(Error('MEDIA_FORMAT')),15000);video.src=url;
})}
export function renderVlogs(box,editor=false,context={},openModule=()=>{}){
 disposeVlogs();const s={owner:profile?.id,busy:false,dirty:false,controller:null};active=s;
 const root=el('section','vlog-section'),status=el('p','media-status'),list=el('div','vlog-list'),form=el('section','media-panel');status.setAttribute('role','status');
 const live=()=>active===s&&root.isConnected&&profile?.id===s.owner&&Auth.active;
 root.append(el('h2','','Les vlogs de Mathilde'),el('p','','Les aventures en vidéo, racontées par les voyageurs.'),status,form,list);box.append(root);
 let current=null,selected=[],library=[],policy=null,coverId=null,covers=[],coverSeq=0,page=0;
 const title=input('text');title.maxLength=120;const description=el('textarea');description.maxLength=2000;
 const date=input('date');date.value=new Date().toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'});if(!date.value)date.value=new Date().toISOString().slice(0,10);
 const audience=el('select');for(const [v,t] of [['private','Brouillon privé'],['members','Membres connectés'],['travelers','Voyageurs uniquement']]){const o=el('option','',t);o.value=v;audience.append(o)}
 const file=input('file');file.accept='video/*';file.multiple=true;
 const quality=el('select');for(const q of ['1080','720']){const o=el('option','',q+'p');o.value=q;quality.append(o)}
 const coverPicker=el('select'),coverPreview=el('div','vlog-cover'),coverStatus=el('p','hint');
 const progress=batchProgress(),chosen=el('div','vlog-clips'),picker=el('select'),editorFields=el('fieldset','vlog-editor');form.hidden=true;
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
 function drawCoverPicker(){coverPicker.replaceChildren();const blank=el('option','','Sans couverture');blank.value='';coverPicker.append(blank);for(const x of covers){const o=el('option','',new Date(x.created_at).toLocaleString('fr-FR')+' · '+x.width+' × '+x.height);o.value=x.id;coverPicker.append(o)}if(coverId&&!covers.some(x=>x.id===coverId)){const o=el('option','','Couverture actuelle');o.value=coverId;coverPicker.append(o)}coverPicker.value=coverId||'';void previewCover()}
 coverPicker.onchange=()=>{coverId=coverPicker.value||null;mark();void previewCover()};
 async function refreshLibrary(){
 const [av,photos]=await Promise.all([Auth.media('list_av'),Auth.media('list').catch(()=>null)]);policy=av;if(!live())return;library=(policy.photos||[]).filter(x=>x.kind==='video'&&x.state==='ready');picker.replaceChildren();for(const x of library){const o=el('option','',new Date(x.created_at).toLocaleString('fr-FR')+' · '+fmt(x.duration_ms)+' · '+Math.round(x.bytes/1024)+' Ko');o.value=x.id;picker.append(o)}
 covers=(photos?.photos||[]).filter(x=>x.state==='ready'&&(!x.kind||x.kind==='photo'));drawCoverPicker();
 }
 const add=button('Ajouter ce clip',()=>{const x=library.find(v=>v.id===picker.value);if(x&&selected.length<MAX_CLIPS&&!selected.some(v=>v.id===x.id)){selected.push(x);change()}});
 const cancel=button('Arrêter après le transfert en cours',()=>s.controller?.abort());cancel.disabled=true;
 const compress=button('Compresser et transférer',async()=>{
 if(!file.files?.length||s.busy)return;if(!navigator.onLine){status.textContent='Connexion nécessaire.';return}
 if(!confirm('Tu es sur Wi-Fi ? Compresser puis envoyer uniquement les versions optimisées dans la photothèque privée ? Une longue vidéo sera découpée automatiquement.'))return;
 const sources=[...file.files];if(sources.length>MAX_CLIPS||sources.some(f=>f.size>1024*1024*1024)){status.textContent='20 fichiers au maximum, 1 Gio maximum par fichier source. Précompresse les gros fichiers sur ton appareil.';return}
 setBusy(true);s.controller=new AbortController();const signal=s.controller.signal;
 try{
 await refreshLibrary();if(!live())return;if(!policy?.enabled)throw Error('MEDIA_PAUSED');
 const work=[];for(const f of sources){const dur=await sourceDuration(f,signal);for(const seg of vlogSegments(dur,MAX_CLIPS-selected.length-work.length))work.push({f,...seg})}
 for(const [i,w] of work.entries()){
 if(signal.aborted||!live())throw Error('MEDIA_CANCELLED');
 progress.update('Compression',i,work.length,0,w.f.name+' · clip '+(i+1));
 const v=await prepareClip(w.f,'video',{...w,signal,inputLimit:1024*1024*1024,limit:policy.video_limit||AV_LIMITS.video,quality:Number(quality.value),progress:n=>{if(live())progress.update('Compression',i,work.length,n,w.f.name+' · '+n+' %')}});
 if(signal.aborted||!live())throw Error('MEDIA_CANCELLED');
 progress.update('Transfert',i,work.length,0,'Clip '+(i+1)+' · envoi');
 const r=await Auth.media('upload_av',v.blob,n=>{if(live())progress.update('Transfert',i,work.length,n===100?99:n,n===100?'Envoi navigateur terminé · traitement serveur (format, stockage, contrôle)…':'Clip '+(i+1)+' · '+n+' %',n===100)});
 if(!live())return;if(r.state!=='ready'||!r.id)throw Error('MEDIA_NETWORK');
 if(!selected.some(x=>x.id===r.id)){selected.push({id:r.id,duration_ms:Math.round(v.duration*1000),label:w.f.name});change()}
 progress.update('Préparation et transfert',i+1,work.length,0,'Clip confirmé par le serveur');
 }
 file.value='';status.textContent='Clips prêts. Enregistre le vlog ou publie-le après vérification.';await refreshLibrary();
 }catch(e){if(live())status.textContent=e.message==='VLOG_DURATION'?'Durée trop longue : 20 clips de 29,5 s maximum (environ 9 min 50). Les clips confirmés restent récupérables.':'Préparation interrompue ('+e.message+(e.stage?' · '+e.stage:'')+'). Les clips confirmés restent dans ta photothèque.';if(live())progress.fail(status.textContent)}
 finally{if(live()){s.controller=null;setBusy(false);drawClips()}}
 });
 const save=button('Enregistrer / publier',async()=>{
 if(!title.value.trim()||!date.value||!selected.length){status.textContent='Titre, date et vidéo nécessaires.';return}
 if(audience.value!=='private'&&!confirm('Publier ce vlog pour les membres choisis ? Les clips et la miniature de couverture choisie seront visibles par ce public.'))return;
 setBusy(true);try{const result=await rpc('save',{id:current?.id||null,revision:current?.revision||0,title:title.value.trim(),description:description.value,filmed_on:date.value,clips:selected.map(x=>x.id),cover:coverId,audience:audience.value});if(!live())return;current={id:result.id,revision:result.revision};s.dirty=false;status.textContent=audience.value==='private'?'Brouillon enregistré.':'Vlog publié.';await load()}catch(e){if(live())status.textContent='Enregistrement refusé ou non confirmé. '+e.message}finally{if(live())setBusy(false)}
 });
 const reset=button('Nouveau vlog',()=>{if(s.dirty&&!confirm('Effacer les modifications non enregistrées ?'))return;current=null;selected=[];coverId=null;drawCoverPicker();title.value=description.value='';audience.value='private';s.dirty=false;progress.clear();drawClips()});
 editorFields.append(field('Titre',title),field('Date',date),field('Description facultative',description),field('Importer une vidéo longue ou plusieurs extraits',file),field('Résolution',quality),compress,progress.box,field('Ou réutiliser un clip vidéo privé',picker),add,chosen,field('Couverture (miniature d’une photo privée, partagée avec le vlog)',coverPicker),coverPreview,coverStatus,field('Visibilité',audience),save,reset);form.append(el('h3','','Créer ou modifier un vlog'),editorFields,cancel);drawClips();
 function drawEpisode(e){
 const card=el('article','media-panel vlog-card'),player=el('video','media-player'),indicator=el('p'),controls=el('div','media-controls');let pos=0,request=0;
 player.controls=true;player.playsInline=true;player.preload='none';player.hidden=true;player.referrerPolicy='no-referrer';
 async function play(index,auto=false){if(index<0||index>=e.clips.length||!live())return;const token=++request;pos=index;indicator.textContent='Chargement du clip '+(pos+1)+' / '+e.clips.length+'…';
 try{const x=await Auth.media('read_vlog',{id:e.clips[pos],post:e.id});if(!live()||!card.isConnected||request!==token)return;player.src=x.url;player.hidden=false;indicator.textContent='Clip '+(pos+1)+' / '+e.clips.length;if(auto)await player.play().catch(()=>{});}catch{if(live()&&request===token)indicator.textContent='Vidéo indisponible ou droits retirés.'}}
 player.onended=()=>{if(pos+1<e.clips.length)void play(pos+1,true)};
 card.append(el('h3','',e.title));vlogCover(card,e,live);card.append(el('p','',e.author+' · '+e.filmed_on+' · '+fmt(e.duration_ms)+(e.mine&&editor?' · '+e.audience:'')),el('p','',e.description),button('Lire le vlog',()=>void play(0,true)),player,indicator,controls);
 if(!editor)card.append(button('Voir cette journée dans le carnet',()=>openModule('journal',true,{date:e.filmed_on})));
 if(e.audience!=='private')vlogDiscussion(card,e.id,live);
 controls.append(button('Clip précédent',()=>void play(pos-1,true)),button('Clip suivant',()=>void play(pos+1,true)));
 if(editor&&e.mine){
 card.append(button('Modifier',()=>{if(s.busy||s.dirty&&!confirm('Remplacer la saisie non enregistrée ?'))return;current=e;title.value=e.title;description.value=e.description;date.value=e.filmed_on;audience.value=e.audience;coverId=e.cover||null;drawCoverPicker();selected=e.clips.map(id=>library.find(x=>x.id===id)||{id});s.dirty=false;drawClips();form.scrollIntoView({block:'start'})}));
 if(e.audience!=='private')card.append(button('Retirer le partage',async()=>{if(s.busy||!confirm('Retirer la diffusion de ce vlog ?'))return;try{await rpc('withdraw',{id:e.id,revision:e.revision});if(live())await load()}catch{if(live())status.textContent='Retrait non confirmé.'}}));
 }list.append(card);if(context.episode===e.id){card.tabIndex=-1;card.focus({preventScroll:true});card.scrollIntoView({block:'start'})}
 }
 async function load(){try{const data=await rpc('list',{visitor:!editor});if(!live())return;list.replaceChildren();if(!data.episodes.length)list.append(el('p','','Aucun vlog à afficher.'));const episodes=data.episodes||[];if(context.episode&&page===0){const ix=episodes.findIndex(e=>e.id===context.episode);if(ix>=0)page=Math.floor(ix/12)}page=Math.min(page,Math.max(0,Math.ceil(episodes.length/12)-1));for(const e of episodes.slice(page*12,page*12+12))drawEpisode(e);if(page>0)list.append(button('Page précédente',()=>{page--;context={...context,episode:null};void load()}));if((page+1)*12<episodes.length)list.append(button('Page suivante',()=>{page++;context={...context,episode:null};void load()}));if(editor&&data.editor){form.hidden=false;await refreshLibrary()}}catch{if(live())status.textContent='Rubrique indisponible ou accès non autorisé.'}}
 void load();
}
