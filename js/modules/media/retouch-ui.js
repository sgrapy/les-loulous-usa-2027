import {stickerUI} from './stickers-ui.js?v=0.8.27';
import {MAX_PROJECT_CHARS} from './stickers-model.js?v=0.8.27';
import {Auth} from '../../services/auth.js?v=0.8.27';
import {create as el} from '../../utils/dom.js?v=0.8.27';
import {compressPhoto,packet,formatBytes,LIMITS} from './compression.js?v=0.8.27';
import {defaults,RANGES,RATIOS,PRESETS,normalize,applyPreset,History,projectJSON,readProject} from './retouch-model.js?v=0.8.27';
import {decodeImage,renderImage,encodeCanvas} from './retouch-render.js?v=0.8.27';
const labels={brightness:'Luminosité',exposure:'Exposition',contrast:'Contraste',saturation:'Saturation',vibrance:'Vibrance',temperature:'Température',tint:'Teinte',highlights:'Hautes lumières',shadows:'Ombres',whites:'Blancs',blacks:'Noirs',sharpness:'Netteté',grain:'Grain',vignette:'Vignettage',blur:'Flou',straighten:'Horizon (°)',left:'Marge gauche (%)',right:'Marge droite (%)',top:'Marge haute (%)',bottom:'Marge basse (%)',textSize:'Taille (%)',textX:'Position X (%)',textY:'Position Y (%)',border:'Bordure (%)'};
const errors={FORMAT_IMAGE:'Format non compatible ou fichier trop volumineux.',DECODE_IMAGE:'Image non décodable sur cet appareil.',DIMENSIONS:'Dimensions non prises en charge (50 mégapixels maximum).',ENCODAGE_INDISPONIBLE:'Format d’export non pris en charge par ce navigateur.',MEDIA_QUOTA:'Plafond atteint. Aucun dépassement autorisé.',MEDIA_PAUSED:'Transferts suspendus.',ACCESS_DENIED:'Accès refusé.',PROJET_INVALIDE:'Projet JSON non compatible.',LOGO_INDISPONIBLE:'Logo indisponible : réessaie ou désactive le logo.',STICKER_IMAGE:'Un sticker image est illisible. Retire-le avant export.'};
const btn=(label,fn)=>{const b=el('button','btn outline',label);b.type='button';b.onclick=fn;return b;};
function select(options){const s=el('select','');for(const [v,t] of options){const o=el('option','',t);o.value=v;s.append(o);}return s;}
function label(t,e){const l=el('label','retouch-label');l.append(el('span','',t),e);return l;}
export function renderRetouch(box,s,initialId=null){
 const root=el('section','retouch-studio'),status=el('p','media-status'),sourceBar=el('div','media-controls'),editor=el('div','retouch-layout'),preview=el('div','retouch-preview'),tools=el('div','retouch-tools'),output=el('div','retouch-output'),canvas=el('canvas','');
 canvas.setAttribute('aria-label','Aperçu de la photo retouchée');status.setAttribute('role','status');
 const picker=el('input','');picker.type='file';picker.accept='image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';
 const library=select([['','Charger ma photothèque…']]);library.disabled=true;
 const sourceLabel=el('p','','Choisis une photo. Aucun transfert avant validation explicite.');
 sourceBar.append(label('Photo de cet appareil (35 Mio max.)',picker),btn('Lister mes photos privées',listPhotos),label('Photo déjà compressée',library),sourceLabel);
 const before=btn('Voir l’original',()=>{compare=!compare;before.textContent=compare?'Voir la retouche':'Voir l’original';render();});
 const undo=btn('Annuler',()=>{draft=history.undo();sync();stickers?.sync(true);render();}),redo=btn('Rétablir',()=>{draft=history.redo();sync();stickers?.sync(true);render();});
 const reset=btn('Réinitialiser',()=>commit(defaults()));
 const toolbar=el('div','media-controls');toolbar.append(before,undo,redo,reset);
 const dimensions=el('p','');preview.append(canvas,dimensions,toolbar);
 editor.append(preview,tools);root.append(status,sourceBar,editor,output);box.append(root);
 let stickers=null,source=null,history=new History(),draft=history.value,compare=false,busy=false,frame=0,request=0,dirty=false,sourceName='photo',loadedId=null;
 const logo=new Image();logo.src=new URL('../../../assets/images/brand/logo-web.webp',import.meta.url).href;logo.onload=()=>schedule();
 const controls=new Map(),live=()=>s.alive&&root.isConnected;
 s.cancel=()=>{request++;cancelAnimationFrame(frame);source?.close();source=null;canvas.width=canvas.height=1;stickers?.reset();};
 const fail=e=>{if(live())status.textContent=errors[e?.code||e?.message]||'Opération impossible ou non confirmée. Vérifie le réseau, le format et les droits.';};
 function lock(v){busy=v;s.working=v;picker.disabled=v;library.disabled=v||library.options.length<2;for(const b of root.querySelectorAll('button, input, select'))if(b!==picker&&b!==library)b.disabled=v;sync();}
 function schedule(){if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=0;render();});}
 function render(){if(!source||!live())return;try{const g=renderImage(canvas,source,compare?defaults():draft,1000,logo,stickers?.images);stickers?.selection();dimensions.textContent=g.width+' × '+g.height+' px (aperçu)'+(compare?' · Source sans retouche':'');}catch(e){fail(e);}}
 function sync(){for(const [k,{input,value}] of controls){if(input.type==='checkbox')input.checked=!!draft[k];else input.value=String(draft[k]);if(value)value.textContent=String(draft[k]);}undo.disabled=busy||!source||!history.canUndo;redo.disabled=busy||!source||!history.canRedo;before.disabled=busy||!source;reset.disabled=busy||!source;editor.hidden=!source;output.hidden=!source;stickers?.sync();}
 function commit(v){if(busy||!source)return;history.push(v);draft=history.value;dirty=true;s.dirty=true;sync();stickers?.sync(true);schedule();}
 function update(k,v,save=true){if(busy||!source)return;const next=normalize({...draft,[k]:v});if(save)commit(next);else{draft=next;sync();schedule();}}
 function group(title,open=false){const d=el('details','retouch-group');d.open=open;d.append(el('summary','',title));tools.append(d);return d;}
 function range(g,k){const [min,max]=RANGES[k],i=el('input',''),value=el('output','');i.type='range';i.min=min;i.max=max;i.step='1';const row=el('div','retouch-range');const lab=label(labels[k],i);row.append(lab,value);g.append(row);controls.set(k,{input:i,value});i.oninput=()=>update(k,Number(i.value),false);i.onchange=()=>update(k,Number(i.value));}
 function bind(g,k,title,i,read){g.append(label(title,i));controls.set(k,{input:i});i.onchange=()=>update(k,read(i));}
 const presets=group('Filtres du voyage',true),preset=select(Object.keys(PRESETS).map(x=>[x,x]));presets.append(label('Choisir un filtre',preset),btn('Appliquer le filtre',()=>commit(applyPreset(draft,preset.value))));
 const basic=group('Réglages rapides',true);for(const k of ['brightness','contrast','saturation','temperature','vignette'])range(basic,k);
 const advanced=group('Réglages avancés');for(const k of ['exposure','vibrance','tint','highlights','shadows','whites','blacks','sharpness','grain','blur'])range(advanced,k);
 const crop=group('Recadrer et redresser');bind(crop,'ratio','Format',select(Object.keys(RATIOS).map(x=>[x,x==='free'?'Libre':x])),x=>x.value);
 crop.append(btn('Pivoter à gauche',()=>commit({...draft,rotation:(draft.rotation+270)%360})),btn('Pivoter à droite',()=>commit({...draft,rotation:(draft.rotation+90)%360})));
 for(const [k,t] of [['flipX','Miroir horizontal'],['flipY','Miroir vertical']]){const i=el('input','');i.type='checkbox';bind(crop,k,t,i,x=>x.checked);}
 for(const k of ['straighten','left','right','top','bottom'])range(crop,k);
 const decor=group('Texte, cadre et logo');const txt=el('input','');txt.type='text';txt.maxLength=160;bind(decor,'text','Texte',txt,x=>x.value);
 bind(decor,'font','Police',select([['sans-serif','Sans sérif'],['serif','Sérif'],['monospace','Machine à écrire']]),x=>x.value);
 for(const [k,t] of [['color','Couleur du texte'],['borderColor','Couleur du cadre']]){const i=el('input','');i.type='color';bind(decor,k,t,i,x=>x.value);}
 for(const k of ['textSize','textX','textY','border'])range(decor,k);
 const logoToggle=el('input','');logoToggle.type='checkbox';bind(decor,'logo','Logo Les Loulous aux USA',logoToggle,x=>x.checked);
 stickers=stickerUI({group:group('Stickers et calques',true),canvas,get:()=>draft.stickers,commit:a=>commit({...draft,stickers:a}),preview:a=>{draft=normalize({...draft,stickers:a});stickers?.sync();schedule();},redraw:schedule,alive:live,busy:()=>busy,compare:()=>compare,status});
 const format=select([['image/jpeg','JPEG'],['image/png','PNG'],['image/webp','WebP']]),size=select([['2560','2560 px'],['1920','1920 px'],['1280','1280 px'],['800','800 px']]),quality=select([['0.85','85 %'],['0.95','95 %'],['0.7','70 %']]);
 const projectPicker=el('input','');projectPicker.type='file';projectPicker.accept='.json,application/json';
 output.append(el('h3','','Exporter une copie'),label('Format du téléchargement',format),label('Côté maximal',size),label('Qualité JPEG / WebP',quality),btn('Télécharger la photo retouchée',()=>void exportPhoto(false)),btn('Ajouter au blog (copie JPEG compressée)',()=>void exportPhoto(true)),el('h3','','Projet de retouche'),el('p','','Le JSON contient les réglages et tes stickers (y compris les images de stickers importées). Pas la photo source. Garde la photo source sur ton appareil et recharge-la avant de rouvrir le projet.'),btn('Exporter les réglages JSON',()=>download(new Blob([projectJSON(draft)],{type:'application/json'}),'retouche-projet.json')),label('Importer des réglages',projectPicker));
 projectPicker.onchange=async()=>{const f=projectPicker.files?.[0];projectPicker.value='';if(!f||busy)return;try{if(f.size>MAX_PROJECT_CHARS)throw Error('PROJET_INVALIDE');const text=await f.text();if(live())commit(readProject(text));}catch(e){fail(e);}};
 function download(blob,name){const u=URL.createObjectURL(blob),a=el('a','');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),15000);}
 async function setSource(file,id=null){
  if(busy||!live())return;if(dirty&&!confirm('Remplacer la photo et abandonner les réglages en cours ?'))return;
  const n=++request;lock(true);status.textContent='Décodage local…';
  try{const img=await decodeImage(file);if(!live()||n!==request){img.close();return;}
   source?.close();source=img;sourceName=file.name||'photo';loadedId=id;void stickers?.locateFile(file,id);history=new History();draft=history.value;stickers?.reset();compare=false;before.textContent='Voir l’original';dirty=false;s.dirty=false;sourceLabel.textContent=(id?'Copie privée compressée':'Fichier local')+' · '+img.width+' × '+img.height+' px';status.textContent='Photo prête. Retouche locale uniquement.';schedule();
  }catch(e){fail(e);}finally{lock(false);}
 }
 picker.onchange=()=>{const f=picker.files?.[0];picker.value='';if(f)void setSource(f);};
 async function listPhotos(){if(busy||!live())return;lock(true);status.textContent='Lecture de la liste privée…';try{const r=await Auth.media('list');if(!live())return;library.replaceChildren();const blank=el('option','','Choisir une photo…');blank.value='';library.append(blank);for(const p of (r.photos||[]).filter(p=>p.state==='ready')){const o=el('option','',p.width+' × '+p.height+' · '+new Date(p.created_at).toLocaleString('fr-FR')+' · '+p.id.slice(0,8));o.value=p.id;library.append(o);}status.textContent=(library.options.length-1)+' photo(s) confirmée(s) parmi les 200 dernières entrées.';}catch(e){fail(e);}finally{lock(false);}}
 async function loadPrivate(id){
  if(!id||busy||!live())return;
  lock(true);status.textContent='Chargement de la copie privée…';let file;
  try{const r=await Auth.media('read',{id});const response=await fetch(r.url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('MEDIA_NETWORK');const blob=await response.blob();if(blob.size>LIMITS.maxBytes||blob.size<1)throw Error('FORMAT_IMAGE');file=new File([blob],'photo-'+id.slice(0,8)+'.jpg',{type:'image/jpeg'});}catch(e){fail(e);}finally{lock(false);}
  if(file&&live())await setSource(file,id);
 }
 library.onchange=()=>{const id=library.value;library.value='';void loadPrivate(id);};
 async function exportPhoto(upload){
  if(busy||!source||!live())return;
  if(upload&&!confirm('Créer une nouvelle photo privée compressée ? Elle sera comptabilisée dans le quota. La photo source ne sera jamais écrasée.'))return;
  if(upload&&!navigator.onLine){status.textContent='Hors connexion : télécharge d’abord la copie localement.';return;}
  lock(true);const out=document.createElement('canvas');status.textContent=upload?'Compression locale…':'Préparation de l’export…';
  try{
   if(draft.logo&&!logo.naturalWidth)throw Error('LOGO_INDISPONIBLE');await stickers.prepare(draft.stickers);if(!live())return;renderImage(out,source,draft,Number(size.value),logo,stickers.images);const type=upload?'image/jpeg':format.value,blob=await encodeCanvas(out,type,upload ? .85 : Number(quality.value));if(!live())return;
   const safe=sourceName.replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9_-]/g,'-').slice(0,60)||'photo';
   if(!upload){download(blob,safe+'-retouche.'+({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[type]);status.textContent='Export local : '+out.width+' × '+out.height+' px · '+formatBytes(blob.size)+'.';return;}
   const optimized=await compressPhoto(new File([blob],'retouche.jpg',{type:'image/jpeg'}));if(!live())return;
   status.textContent='Envoi de la copie privée ('+formatBytes(optimized.main.size+optimized.thumb.size)+')…';
   const data=await packet(optimized.main,optimized.thumb);if(!live())return;
   const r=await Auth.media('upload',data,n=>{if(live())status.textContent='Transfert : '+n+' %';});if(live())status.textContent=r.state==='ready'?(r.duplicate?'Copie déjà enregistrée.':'Copie enregistrée dans Photos.'):'Transfert non confirmé. Actualise la photothèque avant de réessayer.';
  }catch(e){fail(e);}finally{out.width=out.height=1;lock(false);}
 }
 format.onchange=()=>{quality.disabled=format.value==='image/png';};
 sync();if(initialId)void loadPrivate(initialId);
}
