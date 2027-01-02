import {Auth} from '../../services/auth.js?v=0.9.12';
import {create as el} from '../../utils/dom.js?v=0.9.12';
import {prepareClip,AV_LIMITS,startAudio,MAX_VLOG_SOURCE_BYTES,validAVSource} from '../media/av.js?v=0.9.12';
import {batchProgress} from '../media/progress.js?v=0.9.12';
import {vlogSegments,MAX_CLIPS} from './vlog-model.js?v=0.9.12';
const btn=(t,f)=>{const b=el('button','btn outline',t);b.type='button';b.onclick=f;return b};
export function sourceDuration(file,signal){return new Promise((resolve,reject)=>{
 const v=el('video'),url=URL.createObjectURL(file);let timer,done=false;
 const end=e=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);const d=v.duration;v.onloadedmetadata=v.onerror=null;v.removeAttribute('src');v.load();URL.revokeObjectURL(url);e?reject(e):resolve(d)};
 const cancel=()=>end(Error('MEDIA_CANCELLED'));if(signal?.aborted){cancel();return}v.preload='metadata';v.onloadedmetadata=()=>end();v.onerror=()=>end(Error('MEDIA_FORMAT'));signal?.addEventListener('abort',cancel,{once:true});timer=setTimeout(()=>end(Error('MEDIA_FORMAT')),45000);v.src=url;
})}
export function videoEditor(live,changed){
 const box=el('details','media-panel'),files=el('input'),pick=el('select'),quality=el('select'),rows=el('div'),status=el('p'),controls=el('fieldset'),progress=batchProgress();
 files.type='file';files.accept='video/*';files.multiple=true;files.setAttribute('aria-label','Choisir les vidéos');pick.setAttribute('aria-label','Clips privés existants');quality.setAttribute('aria-label','Résolution de la vidéo');
 for(const q of ['1080','720']){const o=el('option','',q+'p');o.value=q;quality.append(o)}quality.value='1080';
 status.setAttribute('role','status');
 let clips=[],library=[],batch=null,busy=false,controller=null;
 const fmt=ms=>Math.round(ms/1000)+' s';
 function render(){
  rows.replaceChildren();if(clips.length)rows.append(el('strong','',clips.length+' / '+MAX_CLIPS+' clips vidéo'));
  clips.forEach((v,i)=>{const row=el('div','media-row'),up=btn('↑',()=>{if(i){[clips[i-1],clips[i]]=[clips[i],clips[i-1]];render();changed()}}),down=btn('↓',()=>{if(i<clips.length-1){[clips[i+1],clips[i]]=[clips[i],clips[i+1]];render();changed()}});
   up.disabled=!i;down.disabled=i===clips.length-1;
   row.append(el('span','',String(i+1)+'. '+(v.label||'Clip vidéo')+(v.duration_ms?' · '+fmt(v.duration_ms):'')),up,down,btn('Retirer',()=>{clips.splice(i,1);render();changed()}));rows.append(row)});
 }
 function add(v){if(clips.length>=MAX_CLIPS||clips.some(x=>x.id===v.id))return false;clips.push(v);render();changed();return true}
 function populate(data){library=(data.photos||[]).filter(x=>x.kind==='video'&&x.state==='ready');pick.replaceChildren();
  for(const x of library){const o=el('option','',new Date(x.created_at).toLocaleString('fr-FR')+' · '+fmt(x.duration_ms)+' · '+Math.round(x.bytes/1024)+' Ko');o.value=x.id;pick.append(o)}
 }
 async function refresh(){try{const data=await Auth.media('list_av');if(live())populate(data);return data}catch(e){if(live())status.textContent='Vidéothèque inaccessible.';throw e}}
 const addExisting=btn('Ajouter le clip sélectionné',()=>{const v=library.find(x=>x.id===pick.value);if(!v||!add(v))status.textContent='Clip déjà ajouté, indisponible ou limite atteinte.';else status.textContent='Clip ajouté.'});
 const pause=btn('Interrompre après le transfert en cours',()=>controller?.abort());pause.disabled=true;
 const compress=btn('Compresser et transférer',async()=>{
  if(busy||!live())return;
  const inputs=[...(files.files||[])];if(!batch&&(!inputs.length||inputs.length>MAX_CLIPS||inputs.some(f=>!validAVSource(f,'video',MAX_VLOG_SOURCE_BYTES)))){status.textContent='Sélectionne 1 à 20 fichiers vidéo (8 Gio maximum par fichier source).';return;}
  if(globalThis.navigator?.onLine===false){status.textContent='Connexion nécessaire.';return;}
  controller=new AbortController();const signal=controller.signal;busy=true;controls.disabled=true;pause.disabled=false;changed();let audio,wake,finished=false;
  try{
   progress.update('Initialisation',0,1,0,'Encodeur local…',true);audio=startAudio(signal);await audio.ready;
   if(!live()||signal.aborted)throw Error('MEDIA_CANCELLED');
   try{navigator.wakeLock?.request('screen').then(lock=>{if(finished||!live())void lock.release().catch(()=>{});else wake=lock}).catch(()=>{})}catch{}
   const policy=await refresh();if(!live()||!policy?.enabled)throw Error('MEDIA_PAUSED');
   if(!batch){const work=[];for(const f of inputs){const duration=await sourceDuration(f,signal);for(const seg of vlogSegments(duration,MAX_CLIPS-clips.length-work.length))work.push({f,...seg})}batch={work,next:0,prepared:null}}
   if(batch.work.length-batch.next>MAX_CLIPS-clips.length)throw Error('VLOG_DURATION');
   for(;batch.next<batch.work.length;){
    const i=batch.next,w=batch.work[i],total=batch.work.length;if(!live()||signal.aborted)throw Error('MEDIA_CANCELLED');if(document.hidden)throw Error('MEDIA_BACKGROUND');
    if(!batch.prepared){progress.update('Compression',i,total,0,w.f.name);batch.prepared=await prepareClip(w.f,'video',{...w,signal,audio,inputLimit:MAX_VLOG_SOURCE_BYTES,limit:policy.video_limit||AV_LIMITS.video,quality:Number(quality.value),progress:n=>{if(live())progress.update('Compression',i,total,n,w.f.name+' · '+n+' %')}})}
    if(!live()||signal.aborted)throw Error('MEDIA_CANCELLED');
    const v=batch.prepared;
    const r=await Auth.media('upload_av',v.blob,n=>{if(live())progress.update('Transfert',i,total,n===100?99:n,n===100?'Contrôle serveur et Backblaze…':'Clip '+(i+1)+' · '+n+' %',n===100)});
    if(!live())return;if(r.state!=='ready'||!r.id)throw Error('MEDIA_NETWORK');
    add({id:r.id,label:w.f.name,duration_ms:Math.round(v.duration*1000)});batch.next++;batch.prepared=null;progress.update('Transfert',batch.next,total,0,'Clip confirmé.');
   }
   batch=null;files.value='';compress.textContent='Compresser et transférer';status.textContent='Clips prêts dans la publication.';await refresh();
  }catch(e){if(live()){status.textContent='Préparation interrompue ('+(e.code||e.message)+'). '+(batch?batch.next+' / '+batch.work.length+' clips confirmés. Reprends sur cette page.':'Vérifie le format et la durée (9 min 50 maximum).');progress.fail(status.textContent);compress.textContent=batch?'Reprendre les clips restants':'Compresser et transférer'}}
  finally{finished=true;try{await wake?.release()}catch{}try{await audio?.close()}catch{}busy=false;controls.disabled=false;pause.disabled=true;changed()}
 });
 files.onchange=()=>{batch=null;progress.clear();compress.textContent='Compresser et transférer';changed()};
 const clear=()=>{controller?.abort();batch=null;clips=[];files.value='';status.textContent='';progress.clear();compress.textContent='Compresser et transférer';render();changed()};
 const load=ids=>{clear();clips=ids.map(id=>({id,label:'Clip existant'}));box.open=!!clips.length;render();changed()};
 const discard=btn('Abandonner les fichiers restants',()=>{if(busy||!confirm('Abandonner les fichiers non confirmés ? Les clips déjà confirmés sont conservés.'))return;batch=null;files.value='';progress.clear();compress.textContent='Compresser et transférer';status.textContent='Fichiers restants retirés.';changed()});
 const browse=btn('Actualiser ma vidéothèque',()=>void refresh().catch(()=>{}));
 box.append(el('summary','','Ajouter des vidéos'),el('p','hint','Original conservé sur ton appareil. Compression locale et découpage automatique en clips de 29,5 s (20 clips maximum). Garde cet onglet ouvert.'),controls,pause,progress.box,status);
 controls.append(files,quality,compress,discard,browse,pick,addExisting,rows);
 box.ontoggle=()=>{if(box.open)void refresh().catch(()=>{})};render();
 return {box,ids:()=>clips.map(x=>x.id),dirty:()=>busy||!!batch||!!clips.length||!!files.files?.length,busy:()=>busy,unfinished:()=>!!batch||!!files.files?.length,clear,load,dispose:()=>{controller?.abort();progress.clear()}};
}
