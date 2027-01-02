import {Auth} from '../../services/auth.js?v=0.9.10';
import {create} from '../../utils/dom.js?v=0.9.10';
import {CONFIG} from '../../config.js?v=0.9.10';
import {GROUPS,TILES,normalizePlates,collectionCount,filteredPlates,coords} from './plates-model.js?v=0.9.10';
const makeButton=(label,fn)=>{const b=create('button','btn outline',label);b.type='button';b.onclick=fn;return b};
const option=(value,label)=>{const o=create('option','',label);o.value=value;return o};
const select=(label,choices)=>{const el=create('select','');el.setAttribute('aria-label',label);el.append(...choices.map(([v,l])=>option(v,l)));return el};
const input=(label,max)=>{const el=create('input','');el.type='text';el.placeholder=label;el.maxLength=max;el.setAttribute('aria-label',label);return el};
const fmt=v=>new Date(v).toLocaleString('fr-FR');
export async function renderPlates(root,{current,back,mode:initialMode}){
 let mode=initialMode|| (Date.now()<Date.parse(CONFIG.departure)?'test':'real'),scope='family',group='US',filter='all',query='',view='album',data,selected=null,position=null,pending=null,busy=false,loadId=0;
 const panel=create('section','plates-panel');
 root.replaceChildren(panel);
 const alive=()=>current()&&panel.isConnected;
 const header=create('div','plates-header');header.append(makeButton('← Jeux et défis',()=>{if(!busy&&(!pending||window.confirm('Quitter la tentative non confirmée ?')))back()}),create('h2','','La chasse aux plaques'));
 const modeSelect=select('Mode de jeu',[['test','Simulation (sans XP réels)'],['real','Voyage réel']]);modeSelect.value=mode;
 const status=create('p','hint','');status.setAttribute('role','status');
 const body=create('div','plates-body');panel.append(header,modeSelect,status,body);
 modeSelect.onchange=()=>{if(busy||pending){modeSelect.value=mode;return}mode=modeSelect.value;selected=null;position=null;load()};
 const error=e=>e?.code==='ACCESS_DENIED'?'Accès suspendu ou photo non autorisée.':e?.code==='GAME_CONFLICT'?'Cette opération est déjà utilisée. Actualise.':'Enregistrement ou chargement non confirmé. Vérifie le réseau et la migration 0.9.10.';
 async function load(message=''){
  const seq=++loadId;status.textContent='Chargement…';body.replaceChildren();data=null;
  try{const r=await Auth.rpc('loulous_plates_read',{p_mode:mode});if(!alive()||seq!==loadId)return;data=normalizePlates(r);status.textContent=message||(mode==='test'?'Simulation : aucun point ne compte pour le voyage réel.':'Collection du voyage réel. Les découvertes sont déclarées par les voyageurs.');draw()}
  catch(e){if(alive()&&seq===loadId){status.textContent=error(e);body.replaceChildren(makeButton('Réessayer',()=>load()))}}
 }
 function draw(){
  if(!alive()||!data)return;
  body.replaceChildren();
  let found=scope==='family'?data.family:data.mine;
  const stats=create('div','games-grid');
  for(const [name,set,xp] of [['Ma collection',data.mine,data.xp],['Collection familiale',data.family,data.family_xp]]){
   const s=collectionCount(data.catalog,set),card=create('article','games-card'),bar=create('progress');bar.max=s.total;bar.value=s.found;bar.setAttribute('aria-label',name);
   card.append(create('h3','',name),create('strong','games-level',s.found+' / '+s.total),bar,create('p','hint',([ ...set ].filter(code=>!code.startsWith('US-')).length)+' bonus · '+xp+' XP'));stats.append(card);
  }
  body.append(stats);
  const controls=create('div','plates-controls');
  const scopeSel=select('Collection',[['family','Famille'],['mine','Moi']]);scopeSel.value=scope;scopeSel.onchange=()=>{scope=scopeSel.value;found=scope==='family'?data.family:data.mine;drawCollection()};
  const groupSel=select('Catégorie',Object.entries(GROUPS));groupSel.value=group;groupSel.onchange=()=>{group=groupSel.value;view='album';drawCollection()};
  const filterSel=select('Afficher',[['all','Toutes'],['missing','À trouver'],['found','Découvertes']]);filterSel.value=filter;filterSel.onchange=()=>{filter=filterSel.value;drawCollection()};
  const search=input('État ou code',80);search.value=query;search.oninput=()=>{query=search.value;drawCollection()};
  const albumBtn=makeButton('Album',()=>{view='album';drawCollection()});const mapBtn=makeButton('Carte des États',()=>{group='US';groupSel.value='US';view='map';drawCollection()});
  controls.append(scopeSel,groupSel,filterSel,search,albumBtn,mapBtn);body.append(controls);
  const form=create('section','games-card plates-form');body.append(form);
  function open(p){selected=p.code;position=null;renderForm();form.scrollIntoView?.({behavior:'smooth',block:'nearest'});}
  function renderForm(){
   form.replaceChildren(create('h3','','Ajouter une découverte'));
   const choice=select('Plaque observée',[['','Choisir une plaque…'],...data.catalog.map(p=>[p.code,p.name+' · '+GROUPS[p.group]])]);choice.value=selected||'';
   const label=input('Lieu ou anecdote courte (facultatif)',100),variant=input('Variante / couleur (facultatif)',80);
   const photo=select('Photo privée existante',[['','Sans photo'],...data.photos.map(p=>[p.id,'Photo du '+fmt(p.created_at)])]);
   const gpsStatus=create('p','hint','Position non enregistrée.');
   const gps=makeButton('Ajouter ma position GPS privée',()=>{if(!navigator.geolocation){gpsStatus.textContent='GPS indisponible.';return}gps.disabled=true;navigator.geolocation.getCurrentPosition(p=>{if(!alive()||!form.contains(gps))return;gps.disabled=false;try{position=coords(p);gpsStatus.textContent='Position privée ajoutée (± '+Math.round(position.p_accuracy)+' m).'}catch{gpsStatus.textContent='Position non valide.'}},()=>{if(alive()){gps.disabled=false;gpsStatus.textContent='GPS indisponible ou refusé.'}},{enableHighAccuracy:false,timeout:10000,maximumAge:60000})});
   const clearGps=makeButton('Retirer la position',()=>{position=null;gpsStatus.textContent='Position non enregistrée.'});
   const submit=makeButton('Enregistrer la découverte',async()=>{
    if(busy||!alive())return;
    if(!pending){
     if(!choice.value){status.textContent='Choisis d’abord une plaque.';return;}
     if(mode==='real'&&Date.now()<Date.parse(CONFIG.departure)&&!window.confirm('Enregistrer dans le voyage réel avant le départ ?'))return;
     pending={p_mode:mode,p_plate:choice.value,p_operation:crypto.randomUUID(),p_label:label.value,p_variant:variant.value,p_photo:photo.value||null,...(position||{})};
    }
    busy=true;[choice,label,variant,photo,gps,clearGps,modeSelect].forEach(el=>el.disabled=true);submit.disabled=true;
    status.textContent='Enregistrement…';
    try{const result=await Auth.rpc('loulous_plates_discover',pending);if(!alive())return;
     if(!result||!Number.isInteger(result.personal)||!Number.isInteger(result.family))throw Error('GAME_INVALID');
     const msg=result.replayed?'Découverte déjà confirmée.':result.personal||result.family?'Découverte confirmée : +'+result.personal+' XP personnels, +'+result.family+' XP famille.':'Nouvelle observation enregistrée, aucun XP supplémentaire.';
     pending=null;busy=false;modeSelect.disabled=false;selected=null;position=null;await load(msg);
    }catch(e){if(alive()){busy=false;submit.disabled=false;submit.textContent='Réessayer la même opération';status.textContent=error(e)+' Réessaie sans modifier la découverte.';cancel.hidden=false}}
   });
   const cancel=makeButton('Abandonner la tentative',()=>{if(busy)return;pending=null;modeSelect.disabled=false;selected=null;position=null;load('Tentative abandonnée ; actualisation de la collection.')});cancel.hidden=true;
   form.append(choice,label,variant,photo,create('p','hint','La photo doit déjà se trouver dans ta photothèque privée. Ne saisis pas le numéro de plaque.'),gps,clearGps,gpsStatus,submit,cancel);
   if(pending){[choice,label,variant,photo,gps,clearGps,modeSelect].forEach(el=>el.disabled=true);submit.textContent='Réessayer la même opération';cancel.hidden=false}
  }
  renderForm();
  const collection=create('section','plates-collection');body.append(collection);
  function drawCollection(){
   collection.replaceChildren();
   albumBtn.setAttribute('aria-pressed',String(view==='album'));mapBtn.setAttribute('aria-pressed',String(view==='map'));
   if(view==='map'){
    collection.append(create('p','hint','Carte en tuiles schématique · touche un État pour enregistrer une découverte.'));
    const wrap=create('div','plates-map-scroll'),map=create('div','plates-map');
    for(const row of TILES)for(const code of row){if(!code){map.append(create('span','plates-map-space'));continue}const p=data.catalog.find(x=>x.code==='US-'+code);const yes=found.has(p.code);const tile=makeButton(code,()=>{if(!busy&&!pending)open(p)});tile.className='plates-tile'+(yes?' found':'');tile.title=p.name+(yes?' · découvert':' · à trouver');tile.setAttribute('aria-label',tile.title);map.append(tile)}wrap.append(map);collection.append(wrap);return;
   }
   const list=filteredPlates(data.catalog,found,{group,filter,query});const n=collectionCount(data.catalog,found,group);
   collection.append(create('h3','',GROUPS[group]+' · '+n.found+'/'+n.total));const grid=create('div','plates-grid');
   for(const p of list){const yes=found.has(p.code),b=makeButton('',()=>{if(!busy&&!pending)open(p)});b.className='plate-card'+(yes?' found':'');b.setAttribute('aria-label',p.name+(yes?' · découvert':' · à trouver'));b.append(create('span','plate-region',GROUPS[p.group]),create('strong','plate-code',p.short),create('span','plate-name',p.name),create('span','plate-state',yes?'✓ Découverte':'À trouver · '+p.points+' XP'));grid.append(b)}
   if(!list.length)grid.append(create('p','hint','Aucune plaque correspondant aux filtres.'));collection.append(grid);
  }
  drawCollection();
  const history=create('section','games-card');history.append(create('h3','','Mes dernières découvertes'));
  if(!data.history.length)history.append(create('p','hint','Aucune découverte enregistrée.'));
  for(const h of data.history){const p=data.catalog.find(x=>x.code===h.plate);const row=create('div','plate-history');row.append(create('strong','',p?.name||h.plate),create('span','hint',fmt(h.seen_at)+' · '+h.points_personal+' XP perso · '+h.points_family+' XP famille'));if(h.label)row.append(create('p','',h.label));if(h.variant)row.append(create('p','hint','Variante : '+h.variant));if(h.latitude!=null)row.append(create('p','hint','GPS privé enregistré'));if(h.photo){row.append(makeButton('Afficher ma photo privée',async()=>{try{const r=await Auth.media('read',{id:h.photo,thumbnail:true});if(!alive()||!row.isConnected)return;const img=create('img','plate-proof');img.alt='Justificatif privé';img.referrerPolicy='no-referrer';img.src=r.url;row.append(img)}catch{if(alive())status.textContent='Photo indisponible ou accès retiré.'}}))}history.append(row)}
  body.append(history);
 }
 await load();
}
