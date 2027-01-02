import {videoEditor} from './post-video-editor.js?v=0.9.11';
import {mountPanorama} from '../media/panorama.js?v=0.9.11';
import {batchProgress} from '../media/progress.js?v=0.9.11';
import {saveAuto,geo} from '../media/photo-geo.js?v=0.9.11';
import {postcard} from "./postcard.js?v=0.9.11";
import {suggest} from './context-values.js?v=0.9.11';
import {decorate} from './layers.js?v=0.9.11';
import {queuePanel} from "./queue-ui.js?v=0.9.11";
import {Auth} from '../../services/auth.js?v=0.9.11';
import {create as el} from '../../utils/dom.js?v=0.9.11';
import {compressPhoto,packet} from '../media/compression.js?v=0.9.11';
import {editLayers} from './layer-editor.js?v=0.9.11';
import {AUDIENCES} from './model.js?v=0.9.11';
const btn=(t,fn)=>{const a=el('button','btn outline',t);a.type='button';a.onclick=fn;return a};
const select=(items)=>{const a=el('select');for(const [v,t] of items){const o=el('option','',t);o.value=v;a.append(o)}a.value=items[0][0];return a};
function label(t,i){const l=el('label','moment-field',t);l.append(i);return l}
function image(src,sticker){
 const f=el('div','moment-frame'),im=el('img');im.alt='Souvenir du voyage';im.referrerPolicy='no-referrer';im.src=src;f.append(im);
 decorate(f,im,sticker);
 return f;
}
export function gallery(host,photos,post){
 const grid=el('div','moment-grid');host.append(grid);
 for(const p of photos){
 const tile=el('div','moment-tile','Chargement…');grid.append(tile);
 async function load(){
 try{const x=await Auth.media(post?'read_post':'read',{id:p.id,post,thumbnail:true});if(!tile.isConnected)return;
 const b=btn('',async()=>{
 const dialog=el('dialog','moment-dialog'),close=btn('Fermer',()=>dialog.close()),stage=el('div','','Chargement…');dialog.append(close,stage);tile.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
 try{const d=await Auth.media(post?'read_post':'read',{id:p.id,post});if(dialog.open){const frame=image(d.url,p.sticker);stage.replaceChildren(frame);mountPanorama(stage,frame.firstChild,{sticker:p.sticker})}}catch{stage.textContent='Photo inaccessible.'}
 });b.className='moment-open';b.append(image(x.url,p.sticker));tile.replaceChildren(b)
 }catch{tile.replaceChildren(btn('Réessayer',load))}
 }
 if(typeof IntersectionObserver==='undefined')void load();else{const obs=new IntersectionObserver(([e])=>{if(e.isIntersecting){obs.disconnect();void load()}});obs.observe(tile)}
 }
}
export function composer(root,state,live,refresh,owner){
 const panel=el('fieldset','moment'),status=el('p'),grid=el('div','moment-grid'),files=el('input'),text=el('textarea'),city=el('input'),people=el('div','journal-people'),tray=el('div','moment-grid'),library=el('details');
 const transfer=batchProgress();
 const story=el("input");story.type="checkbox";
 const rows=[],urls=new Set();let busy=false,current=null,editing=null;
 const videos=videoEditor(live,()=>{story.disabled=videos.ids().length>0||videos.busy();if(story.disabled)story.checked=false;});
 const url=blob=>{const u=URL.createObjectURL(blob);urls.add(u);return u};
 const release=()=>{for(const u of urls)URL.revokeObjectURL(u);urls.clear()};
 files.type='file';files.multiple=true;files.accept='image/*';files.hidden=true;text.placeholder='Raconte ce moment, si tu veux…';text.maxLength=16000;text.rows=3;city.maxLength=80;city.placeholder='Ex. San Francisco, Golden Gate Bridge';
 const mood=select([['','Sans humeur'],...['🤩 Émerveillé','😍 Coup de cœur','😎 Détendu','😂 Mort de rire','🥹 Ému','🥳 En fête','😴 Épuisé','😋 Gourmand','🥾 En exploration','🚗 Sur la route'].map(x=>[x,x])]);
 const audience=select(['private',...state.policy.audiences.filter(x=>['travelers','members','selected'].includes(x))].map(k=>[k,AUDIENCES[k]]));
 const checks=state.members.map(m=>{const c=el('input');c.type='checkbox';c.value=m.id;people.append(label(m.name,c));return c});
 const tools=el('div','moment-tools'),stickers=btn('Décorer la photo sélectionnée',()=>{if(current)editLayers(panel,current,draw,city.value)});
 async function hydrate(row){
  try{const m=(await geo('list',row.id))[row.id];if(m)row.context={location:m,city:m.city,date:m.date.slice(0,10),time:m.date.slice(11,16)}}catch{}
 }
 const cardButton=btn("Carte postale ou collage",()=>{if(busy||videos.busy()||!live())return;if(rows.length<1||rows.length>4){status.textContent="Sélectionne 1 à 4 photos.";return}postcard(panel,rows,city.value,live,c=>{release();current={...c,url:url(c.main),sticker:""};rows.splice(0,rows.length,current);audience.value="private";checks.forEach(c=>c.checked=false);audience.onchange();draw();status.textContent="Montage prêt. Vérifie le texte et les destinataires."})});
 function draw(){
 grid.replaceChildren();stickers.hidden=cardButton.hidden=!rows.length;
 for(const [i,r] of rows.entries()){
 const tile=el('div','moment-tile'),b=btn('',()=>{current=r;draw()});b.className='moment-open';b.setAttribute('aria-pressed',String(current===r));b.append(image(r.url,r.sticker));tile.append(b);
 if(i)tile.append(btn('En premier',()=>{rows.splice(i,1);rows.unshift(r);current=r;draw()}));
 tile.append(btn('Retirer',()=>{rows.splice(i,1);if(current===r)current=rows[0];draw()}));grid.append(tile)
 }
 add.textContent=rows.length?'＋ Ajouter des photos ('+rows.length+'/20)':'＋ Choisir une ou plusieurs photos';
 }
 const add=btn('',()=>files.click());add.className='moment-add';
 files.onchange=async()=>{
 if(videos.busy()){status.textContent='Attends la compression vidéo.';return;}const selected=Array.from(files.files);files.value='';if(!selected.length)return;
 if(rows.length+selected.length>20){status.textContent='20 photos maximum.';return}
 busy=panel.disabled=true;let skipped=0;
 try{for(const [i,f] of selected.entries()){
 status.textContent='Préparation '+(i+1)+' / '+selected.length;
 try{const c=await compressPhoto(f,(phase,n)=>{if(live())transfer.update('Préparation',i,selected.length,n,f.name+' · '+phase)});if(live())transfer.update('Préparation',i,selected.length,99,f.name+' · Lecture du contexte',true);c.context=await suggest(f);if(!live())return;if(rows.some(r=>r.digest===c.digest)){skipped++;continue}
 current={...c,url:url(c.main),sticker:''};rows.push(current);draw()}catch{skipped++}finally{if(live())transfer.update('Préparation',i+1,selected.length,0,(i+1)+' photo(s) examinée(s)')}
 }}finally{busy=panel.disabled=false;status.textContent=skipped?skipped+' fichier(s) en double ou impossible(s) à préparer.':''}
 };
 library.append(el('summary','','Choisir dans ma photothèque'),tray);
 let page=0;
 async function browse(){
 tray.replaceChildren();try{
 const data=await Auth.media('list');if(!live())return;const photos=data.photos.filter(x=>x.state==='ready');
 if(!photos.length)tray.append(el('p','','Aucune photo disponible.'));
 for(const p of photos.slice(page*8,page*8+8)){
 const b=btn('…',()=>{});b.disabled=true;tray.append(b);
 Auth.media('read',{id:p.id,thumbnail:true}).then(x=>{b.replaceChildren(image(x.url,''));b.disabled=false;b.onclick=()=>{
 if(rows.length>=20||rows.some(r=>r.id===p.id)){status.textContent='Photo déjà choisie ou limite atteinte.';return}
 current={id:p.id,url:x.url,sticker:''};rows.push(current);hydrate(current);draw();status.textContent='Photo ajoutée.'}}).catch(()=>b.textContent='Indisponible')
 }
 if(page)tray.append(btn('Précédent',()=>{page--;browse()}));if(photos.length>(page+1)*8)tray.append(btn('Suivant',()=>{page++;browse()}));
 }catch{tray.textContent='Photothèque inaccessible.'}
 }
 library.ontoggle=()=>{if(library.open){page=0;browse()}};
 function clearForm(){if(videos.busy())return;videos.clear();transfer.clear();
 story.checked=false;editing=null;rows.length=0;current=null;release();text.value=city.value=mood.value='';checks.forEach(c=>c.checked=false);audience.value='private';audience.onchange();draw();status.textContent='';
 }
 const cancel=btn("Annuler la saisie",()=>{if(!videos.busy()&&confirm("Effacer la saisie ?"))clearForm()});
 const submit=btn('',async()=>{
 if(videos.busy()||videos.unfinished()){status.textContent='Termine le transfert vidéo ou retire la sélection de fichiers avant de publier.';return;}const ids=videos.ids();
 const a=audience.value,recipients=a==='selected'?checks.filter(x=>x.checked).map(x=>x.value):[];
 if(!rows.length&&!ids.length||a==='selected'&&!recipients.length){status.textContent='Vérifie les médias sélectionnés et les destinataires.';return}
 if(a!=='private'&&state.policy.paused){status.textContent='Diffusion suspendue. Choisis le brouillon privé.';return}
 if(!confirm((a==='private'?'Enregistrer':'Publier')+' '+rows.length+' photo(s) et '+ids.length+' clip(s) vidéo avec les informations affichées pour « '+AUDIENCES[a]+' » ?'+(recipients.length?' '+checks.filter(x=>x.checked).map(c=>c.parentNode.textContent).join(', '):'')))return;
 busy=panel.disabled=true;
 try{
 for(const [i,r] of rows.entries()){
 if(!live())return;
 if(!r.id){status.textContent='Envoi '+(i+1)+' / '+rows.length;
 const binary=await packet(r.main,r.thumb);if(!live())return;const result=await Auth.media('upload',binary,n=>{if(live())transfer.update('Transfert',i,rows.length,n===100?99:n,n===100?'Envoi navigateur terminé · traitement serveur (format, stockage, contrôle)…':'Photo '+(i+1)+' · '+n+' %',n===100)});if(result.state!=='ready'||!result.id)throw Error();r.id=result.id}
 if(r.main&&r.context?.location)await saveAuto(r.id,r.context.location);if(live())transfer.update('Transfert',i+1,rows.length,0,'Photo '+(i+1)+' confirmée');
 }
 if(!live())return;
 transfer.update('Publication',0,1,99,'Enregistrement de la publication…',true);
 if(new Set(rows.map(r=>r.id)).size!==rows.length){status.textContent='Deux photos sont identiques. Retire le doublon.';return}
 const id=editing?.id||crypto.randomUUID(),content={type:story.checked?"story":"express",title:ids.length?'Un instant en vidéo':rows.length===1?'Un instant du voyage':rows.length+' photos du voyage',body:text.value.trim(),city:city.value.trim(),summary:mood.value,...(rows.length?{photos:rows.map(r=>({id:r.id,sticker:r.sticker}))}:{}),...(ids.length?{videos:ids}:{})};
 const rev=await Auth.rpc('loulous_journal_write',{p_id:id,p_action:'save',p_revision:editing?.revision||0,p_content:content,p_audience:null,p_recipients:[]});
 if(!live())return;
 let result='Brouillon privé enregistré.';
 if(a!=='private'){try{await Auth.rpc('loulous_journal_write',{p_id:id,p_action:'publish',p_revision:rev,p_content:null,p_audience:a,p_recipients:recipients});result='Publication envoyée. Actualise le journal pour la voir.'}catch{result='Brouillon enregistré. Diffusion non confirmée, vérifie la liste avant de réessayer.'}}
 videos.clear();story.checked=false;editing=null;rows.length=0;current=null;release();text.value=city.value=mood.value='';checks.forEach(c=>c.checked=false);audience.value='private';audience.onchange();draw();status.textContent=result;transfer.update('Publication',1,1,0,result);await refresh();
 }catch(e){status.textContent='Envoi non confirmé. Vérifie les droits, le quota et tes brouillons. Les médias déjà transférés restent privés. '+(e.code||'')+(e.stage?' · '+e.stage:'');transfer.fail(status.textContent)}
 finally{busy=panel.disabled=false}
 });submit.className='btn';
 audience.onchange=()=>{people.hidden=audience.value!=='selected';submit.textContent=audience.value==='private'?'Enregistrer le brouillon':story.checked?'Publier la story · 24 h':'Publier le moment'};story.onchange=audience.onchange;audience.onchange();
 tools.append(label("Story · 24 h après diffusion, puis archive privée",story),label('Lieu' ,city),label('Humeur',mood));status.role='status';
 panel.append(el('legend','','Partager un moment'),files,add,library,grid,videos.box,transfer.box,stickers,cardButton,text,tools,label('Qui peut voir ce moment ?',audience),people,submit,cancel,status);root.append(panel);draw();
 async function edit(p){
 if(busy||videos.busy()||!live()||!confirm('Remplacer la saisie en cours ? Enregistrer cette modification retirera la version publiée et sa discussion.'))return;
 busy=panel.disabled=true;
 try{
 const loaded=[];
 for(const item of p.content.photos||[]){
 const x=await Auth.media('read',{id:item.id,thumbnail:true});if(!live())return;loaded.push({...item,url:x.url});hydrate(loaded.at(-1))
 }
 release();rows.splice(0,rows.length,...loaded);current=rows[0];editing=p;videos.load(p.content.videos||[]);story.checked=p.content.type==='story';text.value=p.content.body;city.value=p.content.city;mood.value=p.content.summary;
 audience.value='private';checks.forEach(c=>c.checked=false);audience.onchange();draw();status.textContent='Modification en cours · choisis de nouveau les destinataires.';panel.scrollIntoView();
 }catch{status.textContent='Impossible de charger les images.'}finally{busy=panel.disabled=false}
 }
 const stop=owner&&globalThis.indexedDB?queuePanel(panel,owner,live,refresh,()=>{if(editing||busy||videos.dirty()||!rows.length)return null;return {rows,fields:{type:story.checked?"story":"express",title:rows.length===1?"Un instant du voyage":rows.length+" photos du voyage",body:text.value.trim(),city:city.value.trim(),summary:mood.value}}},clearForm):null;
 return {release:()=>{stop?.();videos.dispose();release()},edit,dirty:()=>busy||videos.dirty()||!!rows.length||!!text.value||!!city.value||!!mood.value}
}
