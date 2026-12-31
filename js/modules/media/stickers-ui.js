import {geo,weather,locationOf} from './photo-geo.js?v=0.8.26';
import {inspect} from './exif.js?v=0.8.26';
import {COLLECTIONS,ARTWORK,artworkURL} from './sticker-catalog.js?v=0.8.26';
import {create as el} from '../../utils/dom.js?v=0.8.26';
import {MAX_STICKERS,MAX_IMAGE_CHARS,DESTINATIONS,STYLES,TEMPLATES,THEMES,normalizeLayer,layerFromTemplate,nearestDestination,recommended,hitLayer,positionLayer,rotateAngle,moveOrder} from './stickers-model.js?v=0.8.26';
import {drawSelection} from './stickers-render.js?v=0.8.26';
const b=(t,fn)=>{const a=el('button','btn outline',t);a.type='button';a.onclick=fn;return a;};
const select=(options)=>{const a=el('select','');for(const [v,t] of options){const o=el('option','',t);o.value=v;a.append(o);}return a;};
const field=(t,i)=>{const a=el('label','retouch-label');a.append(el('span','',t),i);return a;};
const input=(type='text')=>{const a=el('input','');a.type=type;if(type==='text')a.maxLength=80;return a;};
export function stickerUI({group,canvas,get,commit,preview,redraw,alive,busy,compare,status}){
 let selected=-1,mode=false,gesture=null,city='',state='',search='',favOnly=false,recentOnly=false,page=0;
 const favorites=new Set(),recent=new Set(),images=new Map(),pending=new Map(),pointers=new Map();
 const zone=el('div','sticker-zone'),library=el('div','sticker-library'),layers=el('div','sticker-layer-list'),props=el('div','sticker-properties'),msg=el('p','');
 msg.setAttribute('role','status');
 const citySelect=select([['','Choisir une destination'],...DESTINATIONS.map(d=>[d[0],d[0]+' · '+d[1]])]);
 const manualState=select([['','État à choisir'],...['Washington','Oregon','Idaho','Nevada','Californie'].map(x=>[x,x])]);
 const gps=b('Suggérer la ville par GPS',()=>{if(!navigator.geolocation){msg.textContent='GPS indisponible.';return;}if(!confirm('Utiliser ta position une seule fois pour proposer une ville ? Les coordonnées ne sont ni enregistrées ni transférées.'))return;gps.disabled=true;navigator.geolocation.getCurrentPosition(p=>{if(!alive())return;gps.disabled=false;const found=nearestDestination(p.coords.latitude,p.coords.longitude,50);if(!found){msg.textContent='Aucune destination connue à moins de 50 km.';return;}choose(found.city,found.state);msg.textContent='Suggestion : '+found.city+' (ville proche). Vérifie avant d’ajouter.';},()=>{if(alive()){gps.disabled=false;msg.textContent='Position indisponible ou permission refusée.';}},{enableHighAccuracy:false,maximumAge:0,timeout:12000});});
 citySelect.onchange=()=>{const d=DESTINATIONS.find(x=>x[0]===citySelect.value);choose(d?.[0]||'',d?.[1]||manualState.value);};
 manualState.onchange=()=>{state=manualState.value;page=0;drawLibrary();};
 function choose(c,s){city=c;state=s;citySelect.value=c;manualState.value=s;page=0;drawLibrary();}
 const filter=input();filter.placeholder='Rechercher un sticker';filter.oninput=()=>{search=filter.value;page=0;drawLibrary();};
 const fav=b('Favoris',()=>{favOnly=!favOnly;page=0;fav.setAttribute('aria-pressed',String(favOnly));drawLibrary();});
 const used=b('Récents',()=>{recentOnly=!recentOnly;page=0;used.setAttribute('aria-pressed',String(recentOnly));drawLibrary();});
 const collection=select([['suggestions','Suggestions par destination'],['all','Toutes les illustrations'],['text','Stickers typographiques'],...COLLECTIONS.map(c=>[c.id,c.label+' · '+({ville:'Ville',etat:'État',theme:'Thème'}[c.kind])])]);
 const styleFilter=select([['','Tous les styles'],...[...new Set(ARTWORK.map(x=>x.visual))].map(x=>[x,x])]);
 const count=el('span','sticker-count'),previous=b('Précédent',()=>{page=Math.max(0,page-1);drawLibrary();}),next=b('Suivant',()=>{page++;drawLibrary();});
 collection.onchange=()=>{page=0;if(collection.value==='text')styleFilter.value='';styleFilter.disabled=collection.value==='text';drawLibrary();};styleFilter.onchange=()=>{page=0;drawLibrary();};
 const paging=el('div','sticker-pages');paging.append(previous,count,next);
 const edit=b('Activer le déplacement tactile',()=>{mode=!mode;canvas.classList.toggle('sticker-touch',mode);edit.textContent=mode?'Quitter le déplacement tactile':'Activer le déplacement tactile';edit.setAttribute('aria-pressed',String(mode));redraw();});
 const value=input();value.placeholder='Ex. 10 juillet, 28 °C, 120 km';const subtitle=input();subtitle.placeholder='Facultatif';
 const dynamic=select(Object.values(TEMPLATES).map(x=>[x.id,x.label]));
 let conditions=null,weatherSeq=0;
 const forecast=el('p');
 function autoValue(){
  const auto=['temperature','weather'].includes(dynamic.value);
  value.readOnly=auto;value.value=auto&&conditions?(dynamic.value==='temperature'?conditions.temp+' °C':conditions.sky):'';
  value.placeholder=auto?'Météo indisponible':'Valeur';
 }
 dynamic.onchange=autoValue;
 async function locateFile(file,id){
  const seq=++weatherSeq;conditions=null;date.value='';choose('','');autoValue();forecast.textContent='Recherche météo…';
  try{
   const loc=id?(await geo('list',id))[id]:locationOf(await inspect(file));
   if(!alive()||seq!==weatherSeq)return;
   if(!loc)throw Error();
   date.value=loc.date.slice(0,10);
   choose(loc.city,DESTINATIONS.find(d=>d[0]===loc.city)?.[1]||'');
   const m=await weather(loc,date.value,loc.date.slice(11,16),'');
   if(!alive()||seq!==weatherSeq)return;
   if(!m)throw Error();
   conditions=m;autoValue();forecast.textContent='Open-Meteo · '+m.temp+' °C · '+m.sky+' · estimation horaire';
  }catch{if(seq===weatherSeq)forecast.textContent='Météo indisponible pour cette photo.'}
 }
 const addDynamic=b('Ajouter le sticker',()=>{
  const t=TEMPLATES[dynamic.value];let v=value.value.trim();
  if(value.readOnly&&!v){msg.textContent='Météo indisponible pour cette photo.';return}
  if(!v&&t.id==='city')v=city;if(!v&&t.id==='state')v=state;
  if(!v){msg.textContent='Renseigne la valeur réelle ou choisis une destination.';return;}
  add(layerFromTemplate(t,v,subtitle.value));value.value='';subtitle.value='';autoValue();
 });
 const date=input('date');const dateAdd=b('Ajouter la date choisie',()=>{if(!date.value)return;const d=new Date(date.value+'T12:00:00Z');if(!Number.isFinite(d.getTime()))return;add(layerFromTemplate(TEMPLATES.date,new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'UTC'}).format(d)));});
 const dayAdd=b('Ajouter le jour du road trip',()=>{if(!date.value)return;const n=Math.round((Date.parse(date.value+'T00:00:00Z')-Date.parse('2027-07-07T00:00:00Z'))/86400000)+1;if(n<1||n>22){msg.textContent='Date en dehors du séjour prévu (7–28 juillet 2027).';return;}add(layerFromTemplate(TEMPLATES.day,'JOUR '+n));});
 const importImage=input('file');importImage.accept='image/png,image/webp,.png,.webp';
 importImage.onchange=async()=>{const f=importImage.files?.[0];importImage.value='';if(!f||busy()||!alive())return;let image=null,buffer=null;
 try{
  if(f.size>5*1024*1024||!['image/png','image/webp'].includes(f.type))throw Error('format');
  image=await createImageBitmap(f);if(image.width*image.height>16000000)throw Error('size');
  buffer=document.createElement('canvas');let side=512,data='';
  for(let n=0;n<6;n++){const q=Math.min(1,side/Math.max(image.width,image.height));buffer.width=Math.max(1,Math.round(image.width*q));buffer.height=Math.max(1,Math.round(image.height*q));const c=buffer.getContext('2d');c.drawImage(image,0,0,buffer.width,buffer.height);data=buffer.toDataURL('image/png');if(data.length<=MAX_IMAGE_CHARS)break;side=Math.floor(side*.7);}
  if(data.length>MAX_IMAGE_CHARS||!alive()||busy())throw Error('size');
  add(normalizeLayer({style:'image',image:data,aspect:buffer.width/buffer.height,text:f.name.slice(0,40),size:40}));
 }catch{if(alive())msg.textContent='Sticker illisible ou trop volumineux. Utilise un PNG/WebP transparent de 5 Mio maximum.';}finally{image?.close();if(buffer)buffer.width=buffer.height=1;}
 };
 zone.append(forecast,field('Destination',citySelect),field('État',manualState),gps,msg,field('Collection',collection),field('Style illustré',styleFilter),field('Rechercher',filter),fav,used,library,paging,el('h4','','Sticker dynamique / texte'),field('Type',dynamic),field('Valeur réelle (saisie)',value),field('Sous-titre',subtitle),addDynamic,field('Date de prise de vue (saisie)',date),dateAdd,dayAdd,el('h4','','Image personnelle'),field('PNG / WebP transparent',importImage),edit,el('h4','','Calques · du fond vers le premier plan'),layers,props);
 group.append(zone);
 function add(l){if(!l||busy()||!alive())return;const a=get();if(a.length>=MAX_STICKERS){msg.textContent='20 stickers maximum.';return;}selected=a.length;commit([...a,{...l,x:50,y:Math.max(20,76-(selected%5)*10)}]);msg.textContent='Sticker ajouté.';}
 function drawLibrary(){
  library.replaceChildren();
  const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const score=t=>{const places=t.forPlace.split(',');return (city&&places.includes(city)?4:0)+(state&&places.includes(state)?2:0)+(COLLECTIONS.find(c=>c.id===t.collection)?.kind==='ville'&&city&&places.includes(city)?2:0);};
  let list=collection.value==='text'?recommended(city,state):collection.value==='all'?ARTWORK:collection.value==='suggestions'?[...ARTWORK].sort((a,b)=>score(b)-score(a)):ARTWORK.filter(t=>t.collection===collection.value);
  list=list.filter(t=>(!styleFilter.value||t.visual===styleFilter.value)&&(!favOnly||favorites.has(t.id))&&(!recentOnly||recent.has(t.id))&&(!search||fold([t.label,t.text,t.forPlace,t.visual,COLLECTIONS.find(c=>c.id===t.collection)?.label].join(' ')).includes(fold(search))));
  const pages=Math.max(1,Math.ceil(list.length/24));page=Math.min(page,pages-1);previous.disabled=page===0;next.disabled=page>=pages-1;count.textContent=list.length+' stickers · '+(page+1)+' / '+pages;
  for(const t of list.slice(page*24,page*24+24)){
   const item=el('div','sticker-choice'),tile=b(t.text,()=>{recent.add(t.id);add(layerFromTemplate(t));drawLibrary();});tile.classList.add('sticker-tile','style-'+t.style);tile.style.setProperty('--sticker-color',t.color);tile.setAttribute('aria-label','Ajouter '+t.label);
   if(t.style==='artwork'){const im=el('img','sticker-artwork');im.src=artworkURL(t.id);im.alt='';im.loading='lazy';tile.replaceChildren(im,el('span','',t.label));}
   const star=b(favorites.has(t.id)?'★':'☆',()=>{favorites.has(t.id)?favorites.delete(t.id):favorites.add(t.id);drawLibrary();});star.setAttribute('aria-label','Favori '+t.label);item.append(tile,star);library.append(item);
  }if(!library.childNodes.length)library.append(el('p','','Aucun résultat.'));
 }
 function update(p,save=true){if(busy()||selected<0)return;const a=get();if(!a[selected]||a[selected].locked&&Object.keys(p).some(k=>k!=='locked'))return;const next=[...a];next[selected]=normalizeLayer({...a[selected],...p});(save?commit:preview)(next);}
 function remove(){const a=get();if(!a[selected]||a[selected].locked)return;const n=a.filter((_,i)=>i!==selected);selected=Math.min(selected,n.length-1);commit(n);}
 function order(d){if(get()[selected]?.locked)return;const a=moveOrder(get(),selected,d);selected=a.index;commit(a.layers);}
 const chooser=select([]);chooser.onchange=()=>{selected=Number(chooser.value);sync(true);redraw();};layers.append(field('Calque sélectionné',chooser));
 const pfields=new Map();
 function prop(k,title,i,read){props.append(field(title,i));pfields.set(k,i);i.onchange=()=>update({[k]:read(i)});}
 for(const [k,t,min,max,step] of [['x','Position X (%)',0,100,1],['y','Position Y (%)',0,100,1],['size','Taille (% du côté court)',5,120,1],['rotation','Rotation (°)',-180,180,1],['opacity','Opacité',.1,1,.05]]){
  const i=input('range');i.min=min;i.max=max;i.step=step;prop(k,t,i,x=>Number(x.value));i.oninput=()=>update({[k]:Number(i.value)},false);
 }
 prop('text','Texte',input(),x=>x.value);prop('subtitle','Sous-titre',input(),x=>x.value);prop('color','Couleur',input('color'),x=>x.value);
 prop('font','Police',select([['sans-serif','Sans sérif'],['serif','Sérif'],['monospace','Machine à écrire']]),x=>x.value);
 prop('mirror','Miroir',input('checkbox'),x=>x.checked);prop('locked','Verrouiller',input('checkbox'),x=>x.checked);
 const dup=b('Dupliquer',()=>{const l=get()[selected];if(l&&!l.locked)add({...l,locked:false});}),down=b('Vers le fond',()=>order(-1)),up=b('Vers le devant',()=>order(1)),del=b('Supprimer',remove);props.append(dup,down,up,del);
 function ensure(l){if(!['image','artwork'].includes(l.style))return Promise.resolve();const key=l.style==='artwork'?l.asset:l.image,src=l.style==='artwork'?artworkURL(l.asset):l.image;if(!src)return Promise.reject(Error('STICKER_IMAGE'));if(images.has(key))return Promise.resolve();if(pending.has(key))return pending.get(key);const task=new Promise((res,rej)=>{const im=new Image();im.onload=()=>{images.set(key,im);pending.delete(key);if(alive())redraw();res();};im.onerror=()=>{pending.delete(key);rej(Error('STICKER_IMAGE'));};im.src=src;});pending.set(key,task);return task;}
 function sync(rebuild=false){
  const a=get();if(selected>=a.length)selected=a.length-1;
  if(rebuild||chooser.options.length!==a.length){chooser.replaceChildren();for(let i=0;i<a.length;i++){const o=el('option','',(i+1)+' · '+(a[i].text||STYLES[a[i].style])+(a[i].locked?' 🔒':''));o.value=String(i);chooser.append(o);}}
  chooser.value=String(selected);chooser.disabled=busy()||!a.length;const l=a[selected];props.hidden=!l;
  if(l)for(const [k,i] of pfields){if(i.type==='checkbox')i.checked=!!l[k];else i.value=String(l[k]);i.disabled=busy()||(l.locked&&k!=='locked')||(['image','artwork'].includes(l.style)&&['text','subtitle','color','font'].includes(k));}
  for(const x of [dup,down,up,del])x.disabled=busy()||!l||l.locked;
  for(const layer of a)ensure(layer).catch(()=>{if(alive())msg.textContent='Un sticker image n’a pas pu être décodé.';});
 }
 function point(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height};}
 function pair(){const p=[...pointers.values()];if(p.length<2)return null;return {x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2,d:Math.hypot(p[1].x-p[0].x,p[1].y-p[0].y),a:Math.atan2(p[1].y-p[0].y,p[1].x-p[0].x)*180/Math.PI};}
 canvas.addEventListener('pointerdown',e=>{
  if(!mode||busy()||compare()||pointers.size>=2)return;const p=point(e);
  if(!pointers.size){selected=hitLayer(get(),p.x,p.y,canvas.width,canvas.height);sync(true);redraw();const l=get()[selected];if(!l||l.locked)return;gesture={index:selected,original:get(),base:l,start:p,pinch:null};}
  if(!gesture)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,p);
  if(pointers.size===2){gesture.base=get()[gesture.index];gesture.pinch=pair();}
 });
 canvas.addEventListener('pointermove',e=>{
  if(!gesture||!pointers.has(e.pointerId))return;e.preventDefault();pointers.set(e.pointerId,point(e));const g=gesture,p=pair();let l;
  if(p&&g.pinch&&g.pinch.d>1){l=positionLayer(g.base,p.x-g.pinch.x,p.y-g.pinch.y,canvas.width,canvas.height);l=normalizeLayer({...l,size:g.base.size*p.d/g.pinch.d,rotation:rotateAngle(g.base.rotation+p.a-g.pinch.a)});}
  else{const v=[...pointers.values()][0];l=positionLayer(g.base,v.x-g.start.x,v.y-g.start.y,canvas.width,canvas.height);}
  const a=[...get()];a[g.index]=l;preview(a);
 });
 function end(e,cancel=false){if(!gesture||!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
  if(cancel){const original=gesture.original;gesture=null;pointers.clear();preview(original);return;}
  if(pointers.size){gesture.base=get()[gesture.index];gesture.start=[...pointers.values()][0];gesture.pinch=null;return;}
  gesture=null;commit(get());
 }
 canvas.addEventListener('pointerup',e=>end(e));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
 drawLibrary();
 return {locateFile,sync,images,prepare:async(a)=>{await Promise.all(a.map(ensure));},selection:()=>{if(mode&&!compare()&&get()[selected])drawSelection(canvas.getContext('2d'),get()[selected],canvas.width,canvas.height);},reset:()=>{selected=-1;mode=false;canvas.classList.remove('sticker-touch');edit.textContent='Activer le déplacement tactile';pointers.clear();gesture=null;images.clear();pending.clear();}};
}
