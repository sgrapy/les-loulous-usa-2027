import {slideshow,slides,choose} from './slideshow.js?v=0.9.11';
import {Auth} from '../../services/auth.js?v=0.9.11';
import {create} from '../../utils/dom.js?v=0.9.11';
import {formatBytes} from './compression.js?v=0.9.11';
import {THEMES,PAGE_SIZE,queryData,metadataData,nextOffset,selectionData} from './albums-model.js?v=0.9.11';
const el=create;
const btn=(label,fn)=>{const b=el('button','btn outline',label);b.type='button';b.onclick=fn;return b;};
const makeInput=(value='',type='text',max=80)=>{const i=el('input','');i.type=type;i.value=value??'';if(type==='text')i.maxLength=max;return i;};
const field=(label,input)=>{const l=el('label','album-field');l.append(el('span','',label),input);return l;};
function select(options,value=''){const e=el('select','');for(const [v,t] of options){const o=el('option','',t);o.value=v;e.append(o);}e.value=value;return e;}
function msg(e){const t=e?.code||e?.message||'';return ({ACCESS_DENIED:'Accès refusé.',ALBUM_CONFLICT:'Cette fiche a été modifiée ailleurs. Actualise puis réessaie.',ALBUM_ARCHIVED:'Restaure cet album avant de le modifier.',ALBUM_LIMIT:'Limite de 200 albums personnels atteinte.'})[t]||'Opération non confirmée. Actualise avant de réessayer.';}
export function renderAlbums(box,s,onRetouch){
 const host=el('section','album-workspace'),status=el('p','media-status'),bar=el('div','album-toolbar'),filters=el('form','album-filters'),actions=el('div','media-controls'),grid=el('div','album-grid'),pager=el('div','media-controls'),formzone=el('div','');
 status.setAttribute('role','status');
 host.append(el('p','','Albums personnels : les médias compressés sont référencés, jamais recopiés.'),status,bar,filters,actions,formzone,grid,pager);box.append(host);
 let data={albums:[],items:[],facets:{},total:0},q={},offset=0,mode='mosaic',picked=new Map(),busy=false;
 const rpc=(action,p_data={})=>Auth.rpc('loulous_albums',{p_action:action,p_data});
 const alive=()=>s.alive&&host.isConnected;
 async function load(reset=false){
  if(busy||!alive())return;
  if(reset){offset=0;picked.clear();formzone.replaceChildren();}
  busy=true;s.working=true;host.setAttribute('aria-busy','true');status.textContent='Chargement…';
  try{const response=await rpc('query',queryData(q,offset));if(!alive())return;data=response;if(offset&&offset>=data.total){offset=Math.max(0,Math.floor((data.total-1)/PAGE_SIZE)*PAGE_SIZE);data=await rpc('query',queryData(q,offset));if(!alive())return;}draw();status.textContent=data.total+' média(s) confirmé(s).';}
  catch(e){if(alive()){grid.replaceChildren();pager.replaceChildren();status.textContent=msg(e);}}
  finally{busy=false;s.working=false;host.removeAttribute('aria-busy');}
 }
 async function mutate(action,payload,after){
  if(busy||!alive())return;busy=true;s.working=true;status.textContent='Enregistrement…';host.setAttribute('aria-busy','true');
  try{const response=await rpc(action,payload);if(!alive())return;after?.(response);formzone.replaceChildren();picked.clear();}
  catch(e){if(alive())status.textContent=msg(e);return;}
  finally{busy=false;s.working=false;host.removeAttribute('aria-busy');}
  await load();
 }
 function editAlbum(album){
  if(busy)return;
  const title=makeInput(album?.title||'','text',100),desc=el('textarea','');desc.maxLength=500;desc.value=album?.description||'';
  const f=el('form','media-panel');f.append(el('h3','',album?'Modifier l’album':'Nouvel album'),field('Nom',title),field('Description',desc));
  title.required=true;const save=el('button','btn','Enregistrer');save.type='submit';f.append(save,btn('Annuler',()=>formzone.replaceChildren()));
  f.onsubmit=e=>{e.preventDefault();if(!title.value.trim())return;void mutate(album?'edit':'create',{album:album?.id,title:title.value.trim(),description:desc.value},r=>{q={album:album?.id||r.id};offset=0;});};
  formzone.replaceChildren(f);title.focus();
 }
 function meta(item){
  if(busy)return;
  const f=el('form','media-panel'),inputs={};
  f.append(el('h3','','Classer le média'));
  for(const [key,label,max] of [['caption','Légende',200],['city','Ville',80],['region','État / région',80],['photographer','Photographe',80]]){inputs[key]=makeInput(item[key],'text',max);f.append(field(label,inputs[key]));}
  inputs.shot_day=makeInput(item.shot_day,'date');const themeOptions=[['','Aucune collection'],...THEMES.map(t=>[t,t])];if(item.theme&&!THEMES.includes(item.theme))themeOptions.push([item.theme,item.theme]);inputs.theme=select(themeOptions,item.theme);inputs.rating=select(Array.from({length:6},(_,n)=>[String(n),n===0?'Non noté':n+' / 5']),String(item.rating));inputs.favorite=el('input','');inputs.favorite.type='checkbox';inputs.favorite.checked=item.favorite;
  f.append(field('Date de prise de vue (saisie manuelle)',inputs.shot_day),field('Collection thématique',inputs.theme),field('Note',inputs.rating),field('Favori',inputs.favorite));
  const save=el('button','btn','Enregistrer');save.type='submit';f.append(save,btn('Annuler',()=>formzone.replaceChildren()));
  f.onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,k==='favorite'?v.checked:v.value]));void mutate('meta',metadataData(item,values));};
  formzone.replaceChildren(f);inputs.caption.focus();f.scrollIntoView?.({block:'nearest'});
 }
 async function show(item,preview,thumb=false){
  const button=preview.querySelector('button');if(button)button.disabled=true;
  try{const r=await Auth.media(item.kind==='photo'?'read':'read_av',{id:item.id,...(thumb?{thumbnail:true}:{})});if(!alive()||!preview.isConnected)return;
   if(item.kind==='photo'){const img=el('img','');img.alt=item.caption||'Photo privée';img.referrerPolicy='no-referrer';img.src=r.url;img.onerror=()=>{preview.replaceChildren(btn('Réessayer',()=>void show(item,preview,thumb)));};preview.replaceChildren(img);}
   else{const player=el(item.kind==='video'?'video':'audio','media-player');player.controls=true;player.preload='metadata';player.referrerPolicy='no-referrer';player.src=r.url;player.onerror=()=>preview.replaceChildren(btn('Renouveler le lien',()=>{closeShow=slideshow(host,pagePhotos,alive,pagePhotos.indexOf(item),false)}));preview.replaceChildren(player);}
  }catch(e){if(alive()){status.textContent=msg(e);if(button)button.disabled=false;}}
 }
 let observer,closeShow,automatic=true,active=0,waiting=[];
 s.cancel=()=>{observer?.disconnect();waiting=[];closeShow?.()};
 function pump(){
  while(active<4&&waiting.length){
   const [item,preview]=waiting.shift();
   if(!alive()||!preview.isConnected)continue;
   active++;show(item,preview,true).finally(()=>{active--;pump()});
  }
 }
 function draw(){
  observer?.disconnect();waiting=[];
  if(automatic&&typeof IntersectionObserver!=='undefined'){
   const byNode=new WeakMap();
   observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting&&entry.target.isConnected){
     observer.unobserve(entry.target);waiting.push([byNode.get(entry.target),entry.target]);
    }
    pump();
   });
   observer.watch=(item,node)=>{byNode.set(node,item);observer.observe(node)};
  }else observer=null;
  const auto=el('input');auto.type='checkbox';auto.checked=automatic;
  auto.onchange=()=>{automatic=auto.checked;draw()};
  const pagePhotos=slides(data.items);
  const play=btn('Diaporama',()=>{const photos=picked.size?slides([...picked.values()]):pagePhotos;if(photos.length)closeShow=slideshow(host,photos,alive)});

  bar.replaceChildren();filters.replaceChildren();actions.replaceChildren();grid.replaceChildren();pager.replaceChildren();
  const album=data.albums.find(a=>a.id===q.album);
  const albumSelect=select([['','Tous mes médias'],...data.albums.map(a=>[a.id,(a.archived?'[Archivé] ':'')+a.title+' · '+a.count])],q.album||'');
  albumSelect.onchange=()=>{if(busy)return;q={album:albumSelect.value};void load(true);};
  bar.append(field('Album',albumSelect),btn('Nouvel album',()=>editAlbum()),btn('Actualiser',()=>void load()));
  if(album){
   bar.append(btn('Modifier',()=>editAlbum(album)),btn(album.archived?'Restaurer':'Archiver',()=>void mutate(album.archived?'restore':'archive',{album:album.id})),btn('Supprimer l’album',()=>{if(confirm('Supprimer cet album et ses associations, sans supprimer les médias ?'))void mutate('delete',{album:album.id},()=>{q={};offset=0;});}));
   if(album.description)bar.append(el('p','',album.description));
   if(album.effective_cover){const c=el('div','album-cover');c.append(btn('Afficher la couverture',()=>void show({id:album.effective_cover,kind:'photo'},c,true)));bar.append(c);}
   if(!album.archived&&album.cover)bar.append(btn('Couverture automatique',()=>void mutate('cover',{album:album.id,media:null})));
  }
  const opts=(all,arr)=>[['',all],...(arr||[]).map(t=>[String(t),String(t)])];
  const fields={
   kind:select([['','Tous les formats'],['photo','Photos'],['video','Vidéos'],['audio','Audios']],q.kind||''),
   city:select(opts('Toutes les villes',data.facets.cities),q.city||''),
   region:select(opts('Tous les États',data.facets.regions),q.region||''),
   day:select(opts('Toutes les journées',data.facets.days),q.day||''),
   photographer:select(opts('Tous les photographes',data.facets.photographers),q.photographer||''),
   theme:select(opts('Toutes les collections',THEMES),q.theme||''),
   sort:select([['','Ajouts récents'],['rating','Mieux notés']],q.sort||''),
   search:makeInput(q.search||'','text',100)
  };
  for(const [k,l] of Object.entries({kind:'Type',city:'Ville',region:'État',day:'Journée',photographer:'Photographe',theme:'Collection',sort:'Trier',search:'Rechercher'}))filters.append(field(l,fields[k]));
  for(const [k,l] of [['favorite','Favoris uniquement'],['unclassified','Sans album actif']]){fields[k]=el('input','');fields[k].type='checkbox';fields[k].checked=!!q[k];filters.append(field(l,fields[k]));}
  const submit=el('button','btn','Filtrer');submit.type='submit';filters.append(submit,btn('Réinitialiser',()=>{if(busy)return;q={album:q.album};void load(true);}));
  filters.onsubmit=e=>{e.preventDefault();if(busy)return;q={album:q.album,...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.type==='checkbox'?v.checked:v.value]))};void load(true);};
  const layout=select([['mosaic','Mosaïque'],['grid','Grille'],['list','Liste']],mode);layout.onchange=()=>{mode=layout.value;grid.className='album-grid album-'+mode;};actions.append(field('Vue',layout));
  const target=select([['','Choisir un album…'],...data.albums.filter(a=>!a.archived).map(a=>[a.id,a.title])]);
  const count=el('span','','0 sélectionné(s)');const add=btn('Ajouter la sélection',()=>{if(target.value&&picked.size)void mutate('add',selectionData(target.value,picked.keys()));});
  const remove=btn('Retirer de cet album',()=>{if(album&&picked.size&&confirm('Retirer les références sélectionnées ? Les médias restent disponibles.'))void mutate('remove',selectionData(album.id,picked.keys()));});
  const selection=()=>{
   count.textContent=picked.size+' / 24 sélectionnés';
   add.disabled=!picked.size||!target.value;remove.disabled=!picked.size;
   const n=picked.size?slides([...picked.values()]).length:pagePhotos.length;
   play.disabled=!n;play.textContent='Diaporama · '+(picked.size?'sélection':'page')+' ('+n+')';
  };
  target.onchange=selection;
  function sync(){
   grid.querySelectorAll('input[type=checkbox]').forEach((x,i)=>x.checked=picked.has(data.items[i].id));selection();
  }
  actions.append(field('Miniatures automatiques',auto),play,count,field('Ajouter à',target),add,
   btn('Sélectionner la page',()=>{if(!choose(picked,data.items))status.textContent='Limite de 24 médias atteinte. Sélection partielle.';sync()}),
   btn('Désélectionner tout',()=>{picked.clear();sync()}));
  if(album&&!album.archived)actions.append(remove);
  selection();grid.className='album-grid album-'+mode;
  for(const item of data.items){
   const card=el('article','album-card media-panel'),preview=el('div','album-preview');
   preview.append(btn(item.kind==='photo'?'Afficher la miniature':item.kind==='video'?'Lire la vidéo':'Écouter',()=>void show(item,preview,item.kind==='photo')));
   const checkbox=el('input','');checkbox.type='checkbox';checkbox.checked=picked.has(item.id);checkbox.onchange=()=>{
    if(!checkbox.checked)picked.delete(item.id);
    else if(!choose(picked,[item])){checkbox.checked=false;status.textContent='24 médias maximum.'}
    selection();
   };
   card.append(preview,el('strong','',item.caption||({photo:'Photo',video:'Vidéo',audio:'Audio'})[item.kind]),el('p','',[item.city,item.region,item.theme].filter(Boolean).join(' · ')||'Sans classement'),el('p','',formatBytes(item.bytes+item.thumb_bytes)+' · '+(item.shot_day?'Prise de vue : '+item.shot_day:'Import : '+new Date(item.created_at).toLocaleDateString('fr-FR'))),el('p','',(item.favorite?'♥ Favori · ':'')+(item.rating?item.rating+'/5':'Non noté')),field('Sélectionner',checkbox),btn('Classer / noter',()=>meta(item)));
   if(item.kind==='photo'){card.append(btn('Ouvrir en grand',()=>{closeShow=slideshow(host,pagePhotos,alive,pagePhotos.indexOf(item),false)}));if(onRetouch)card.append(btn('Retoucher',()=>onRetouch(item.id)));if(album&&!album.archived)card.append(btn('Choisir comme couverture',()=>void mutate('cover',{album:album.id,media:item.id})));}
   grid.append(card);if(item.kind==='photo')observer?.watch(item,preview);
  }
  if(!data.items.length)grid.append(el('p','','Aucun média correspondant.'));
  const prev=btn('Précédent',()=>{if(busy)return;offset=Math.max(0,offset-PAGE_SIZE);void load();}),next=btn('Suivant',()=>{if(busy)return;offset=nextOffset(offset,data.total);void load();});
  prev.disabled=offset===0;next.disabled=offset+PAGE_SIZE>=data.total;
  pager.append(prev,el('span','',data.total?Math.floor(offset/PAGE_SIZE)+1+' / '+Math.ceil(data.total/PAGE_SIZE):'0 / 0'),next);
 }
 bar.append(btn('Charger les albums',()=>void load()));void load();
}
