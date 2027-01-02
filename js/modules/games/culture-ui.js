import {Auth} from '../../services/auth.js?v=0.9.12';
import {create as el} from '../../utils/dom.js?v=0.9.12';
import {CONFIG} from '../../config.js?v=0.9.12';
import {coords} from './plates-model.js?v=0.9.12';
import {loadEngine,mapStyle} from '../cartography/providers.js?v=0.9.12';
import {UNIVERSES,RELATIONS,ICONS,normalizeCulture,discovered,filterCulture} from './culture-model.js?v=0.9.12';
let dispose=()=>{};
export function disposeCulture(){dispose();dispose=()=>{}}
const btn=(t,f)=>{const b=el('button','btn outline',t);b.type='button';b.onclick=f;return b};
const select=(label,choices,value='')=>{const s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of choices){const o=el('option','',t);o.value=v;s.append(o)}s.value=value;return s};
const field=(t,x)=>{const l=el('label','bingo-field',t);l.append(x);return l};
const link=(t,u)=>{const a=el('a','btn outline',t);a.href=u;a.target='_blank';a.rel='noopener noreferrer';return a};
const fmt=v=>new Date(v).toLocaleString('fr-FR');
export async function renderCulture(root,{current,back,mode:initialMode}){
 disposeCulture();
 let mode=initialMode||(Date.now()<Date.parse(CONFIG.departure)?'test':'real'),scope='individual',data,seq=0,busy=false,pending=null,map=null,mapSeq=0,detailSeq=0,closed=false;
 const panel=el('section','challenge-panel culture-panel'),header=el('div','plates-header'),status=el('p','hint'),body=el('div'),detail=el('section','challenge-detail'),list=el('div','challenge-grid'),mapBox=el('div','culture-map-wrap');
 const modeSel=select('Mode de jeu',[['test','Simulation (XP séparés)'],['real','Voyage réel']],mode),scopeSel=select('Collection',[['individual','Ma collection'],['family','Collection familiale']],scope);
 const alive=()=>!closed&&current()&&panel.isConnected;
 function closeMap(){mapSeq++;map?.remove();map=null;mapBox.replaceChildren();mapBox.hidden=true}
 dispose=()=>{closed=true;seq++;detailSeq++;closeMap();data=null};
 header.append(btn('← Jeux et défis',()=>{if(!busy&&(!pending||confirm('Quitter la tentative non confirmée ?'))){disposeCulture();back()}}),el('h2','','Cinéma et culture'));
 const controls=el('div','challenge-filters');controls.append(field('Mode',modeSel),field('Collection',scopeSel));status.setAttribute('role','status');
 panel.append(header,controls,status,body);root.replaceChildren(panel);
 const err=e=>/ACCESS_DENIED|MEDIA_DENIED|42501/.test(String(e?.code)+' '+String(e?.message))?'Accès ou média non autorisé.':'Opération non confirmée. Vérifie le réseau et la migration 0.9.12.';
 modeSel.onchange=()=>{if(busy||pending){modeSel.value=mode;return}mode=modeSel.value;void load()};
 scopeSel.onchange=()=>{if(busy||pending){scopeSel.value=scope;return}scope=scopeSel.value;draw()};
 async function load(message=''){
  const n=++seq;detailSeq++;closeMap();data=null;modeSel.disabled=scopeSel.disabled=true;status.textContent='Chargement…';body.replaceChildren();
  try{const r=normalizeCulture(await Auth.rpc('loulous_culture_read',{p_mode:mode}));if(!alive()||n!==seq)return;data=r;modeSel.disabled=scopeSel.disabled=false;status.textContent=message||(mode==='test'?'Simulation : aucun XP ne compte pour le voyage réel.':'Progression réelle synchronisée.');draw()}
  catch(e){if(alive()&&n===seq){modeSel.disabled=scopeSel.disabled=false;status.textContent=err(e);body.replaceChildren(btn('Réessayer',()=>load(message)))}}
 }
 function preview(id,container){
  container.replaceChildren(el('p','hint','Chargement du média privé…'));
  Auth.media('read',{id,thumbnail:true}).then(r=>{if(!alive()||!container.isConnected)return;const img=el('img','challenge-preview');img.alt='Mon souvenir privé';img.referrerPolicy='no-referrer';img.src=r.url;container.replaceChildren(img)}).catch(()=>{if(alive()&&container.isConnected)container.replaceChildren(el('p','hint','Média indisponible.'))});
 }
 async function showMap(rows){
  closeMap();const n=++mapSeq;mapBox.hidden=false;
  const canvas=el('div','culture-map'),note=el('p','hint','Chargement de la carte…');
  mapBox.append(btn('Fermer la carte',closeMap),note,canvas);
  const pts=rows.filter(c=>c.latitude!==null);
  if(!pts.length){note.textContent='Aucun repère géographique pour cette sélection. Les fiches donnent accès à la recherche cartographique.';canvas.hidden=true;return}
  try{const lib=await loadEngine();if(!alive()||n!==mapSeq)return;
   const instance=new lib.Map({container:canvas,style:mapStyle('road'),center:[-121,40],zoom:4});map=instance;
   const bounds=new lib.LngLatBounds();
   for(const c of pts){const b=btn(ICONS[c.universe]+(discovered(data,c,scope)?' ✓':''),()=>{if(!busy&&!pending)open(c)});b.className='culture-map-pin '+(discovered(data,c,scope)?'is-found':'');b.title=c.title;b.setAttribute('aria-label',c.title);new lib.Marker({element:b}).setLngLat([c.longitude,c.latitude]).addTo(instance);bounds.extend([c.longitude,c.latitude])}
   instance.fitBounds(bounds,{padding:48,maxZoom:12,duration:0});instance.addControl(new lib.NavigationControl());
   note.textContent=pts.length+' repères approximatifs sur '+rows.length+' fiches. Ne pas utiliser comme itinéraire de navigation.';
   instance.on('error',()=>{if(alive()&&n===mapSeq)note.textContent='Fond de carte partiellement indisponible. Consulte les fiches.'});
  }catch{if(alive()&&n===mapSeq)note.textContent='Carte indisponible. Consulte les liens dans les fiches.'}
 }
 function draw(){
  if(!data||!alive())return;closeMap();detailSeq++;body.replaceChildren();detail.replaceChildren();detail.hidden=true;list.replaceChildren();
  const stats=el('div','games-grid');
  for(const [name,value] of [['Mes XP cinéma',data.xp],['XP familiaux cinéma',data.family_xp],['Lieux découverts',data.catalog.filter(c=>discovered(data,c,scope)).length+' / '+data.catalog.length]]){
   const card=el('article','games-card');card.append(el('span','hint',name),el('strong','games-level',String(value)));stats.append(card)
  }
  const filters=el('div','challenge-filters'),query=el('input');query.type='search';query.placeholder='Lieu, ville, œuvre…';query.setAttribute('aria-label','Rechercher un lieu culturel');
  const universe=select('Univers',[['','Tous'],...Object.entries(UNIVERSES)]),relation=select('Fiabilité',[['','Toutes'],...Object.entries(RELATIONS)]),city=select('Ville',[['','Toutes'],...[...new Set(data.catalog.map(c=>c.city))].sort().map(v=>[v,v])]),state=select('Progression',[['','Tous'],['todo','À découvrir'],['done','Découverts']]);
  filters.append(field('Recherche',query),field('Univers',universe),field('Association',relation),field('Ville',city),field('Progression',state));
  let rows=[];
  const redraw=()=>{closeMap();list.replaceChildren();rows=filterCulture(data,{scope,query:query.value,universe:universe.value,relation:relation.value,city:city.value,state:state.value});
   for(const c of rows){const card=el('article','games-card culture-card'),top=el('div','culture-card-top'),done=discovered(data,c,scope);
    top.append(el('span','culture-icon',ICONS[c.universe]),el('span','challenge-tag',done?'✓ Découvert':'25 XP'));
    card.append(top,el('h3','',c.title),el('p','hint',c.city+' · '+c.state),el('span','culture-relation relation-'+c.relation,RELATIONS[c.relation]),el('p','',c.work),btn('Ouvrir la fiche',()=>{if(!busy&&!pending)open(c)}));list.append(card)}
   if(!rows.length)list.append(el('p','hint','Aucun lieu correspondant.'))};
  for(const f of [universe,relation,city,state])f.onchange=redraw;query.oninput=redraw;
  body.append(stats,el('p','hint','Les comparaisons GTA V ne constituent pas une confirmation de modèle réel. Découvre les lieux depuis les espaces autorisés, à l’arrêt.'),filters,btn('Afficher la carte des lieux',()=>showMap(rows)),mapBox,detail,list);redraw();
 }
 function open(c){
  const n=++detailSeq;detail.replaceChildren();detail.hidden=false;
  detail.append(el('h3','',ICONS[c.universe]+' '+c.title),el('span','culture-relation relation-'+c.relation,RELATIONS[c.relation]),el('p','hint',c.city+' · '+c.state+' · '+c.work),el('p','',c.description),el('p','','Défi photo : '+c.photo_tip),el('p','hint','Accès : '+c.access_note),
   link('Source touristique / culturelle',c.source),...(c.source2?[link('Source complémentaire',c.source2)]:[]),link('Rechercher le lieu sur la carte','https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(c.title+', '+c.city+', '+c.state+', USA')),
   btn('Fermer la fiche',()=>{if(!busy&&!pending){detailSeq++;detail.hidden=true;detail.replaceChildren()}}));
  const old=data.history.find(x=>x.place===c.code);
  if(old){detail.append(el('p','', '✓ Découvert le '+fmt(old.at)+' · '+(old.method==='gps'?'GPS':'Confirmation personnelle')),el('p','',old.note));if(old.photo){const p=el('div');detail.append(btn('Voir ma photo privée',()=>preview(old.photo,p)),p)}detail.scrollIntoView?.({block:'nearest'});return}
  if(data.family.includes(c.code))detail.append(el('p','hint','Déjà dans la collection familiale ; tu peux encore gagner tes 25 XP personnels.'));
  const note=el('textarea');note.maxLength=1000;note.placeholder='Anecdote privée (facultative)';
  const picker=select('Photo facultative',[['','Sans photo'],...data.media.map(m=>[m.id,fmt(m.at)+' · '+Math.round(m.bytes/1024)+' Ko'])]);
  const prev=el('div'),gpsText=el('p','hint','Validation manuelle disponible.');let gps=null,gpsVersion=0;
  const check=el('input');check.type='checkbox';
  const locate=btn('Vérifier ma présence GPS',()=>{if(busy||pending)return;const v=++gpsVersion;gps=null;gpsText.textContent='Recherche GPS…';sync();if(!globalThis.navigator?.geolocation){gpsText.textContent='GPS indisponible.';return}navigator.geolocation.getCurrentPosition(p=>{if(!alive()||n!==detailSeq||v!==gpsVersion||busy||pending)return;try{gps=coords(p);gpsText.textContent='GPS prêt · précision '+Math.round(gps.p_accuracy)+' m. Les coordonnées ne sont pas conservées.'}catch{gpsText.textContent='GPS indisponible.'}sync()},()=>{if(alive()&&n===detailSeq&&v===gpsVersion){gpsText.textContent='GPS indisponible. Validation manuelle possible.';sync()}},{timeout:12000,maximumAge:0,enableHighAccuracy:true})});
  const clear=btn('Utiliser la validation manuelle',()=>{gpsVersion++;gps=null;gpsText.textContent='Validation manuelle disponible.';sync()});
  const look=btn('Aperçu photo',()=>{if(picker.value)preview(picker.value,prev)});
  const submit=btn('Enregistrer ma découverte',async()=>{
   if(!alive()||busy)return;
   if(!pending){if(!check.checked)return;if(mode==='real'&&!confirm('Confirmer cette découverte réelle ?'))return;pending={p_mode:mode,p_place:c.code,p_operation:crypto.randomUUID(),p_method:gps?'gps':'manual',p_note:note.value,p_photo:picker.value||null,...(gps||{})}}
   busy=true;sync();status.textContent='Validation serveur…';
   try{const r=await Auth.rpc('loulous_culture_submit',pending);if(!alive())return;if(!['done','already','outside','imprecise'].includes(r.status)||![r.personal,r.family].every(Number.isInteger))throw Error('GAME_INVALID');
    pending=null;busy=false;
    if(r.status==='outside'||r.status==='imprecise'){status.textContent=r.status==='outside'?'Hors de la zone. Confirme manuellement uniquement si tu es réellement sur place.':'Signal GPS trop imprécis.';sync();return}
    await load(r.status==='already'?'Déjà découvert : aucun XP supplémentaire.':'Découverte confirmée · +'+r.personal+' XP personnels · +'+r.family+' XP familiaux.');
   }catch(e){if(alive()){busy=false;status.textContent=err(e)+' Réessaie la même opération ou actualise.';sync()}}
  });
  const abandon=btn('Abandonner la tentative et actualiser',()=>{if(!busy&&confirm('Actualiser avant toute nouvelle validation ?')){pending=null;void load()}});
  function sync(){const locked=busy||!!pending;modeSel.disabled=scopeSel.disabled=locked;for(const x of [picker,note,check,locate,clear,look])x.disabled=locked;submit.disabled=busy||(!pending&&!check.checked);submit.textContent=pending?'Réessayer la validation':'Enregistrer ma découverte';abandon.hidden=!pending;abandon.disabled=busy}
  check.onchange=sync;
  detail.append(field('Photo compressée existante (facultative)',picker),look,prev,field('Anecdote privée',note),...(c.latitude!==null?[locate,clear]:[]),gpsText,field('Je confirme avoir découvert ce lieu depuis un espace autorisé.',check),submit,abandon);sync();detail.scrollIntoView?.({block:'nearest'});
 }
 await load();
}
