import {Auth} from '../../services/auth.js?v=0.9.10';
import {create as el} from '../../utils/dom.js?v=0.9.10';
import {CONFIG} from '../../config.js?v=0.9.10';
import {coords} from './plates-model.js?v=0.9.10';
import {DIFFICULTIES,KINDS,normalizeChallenges,completion,filtered,compatible,suggestions} from './challenges-model.js?v=0.9.10';
const btn=(t,f)=>{const b=el('button','btn outline',t);b.type='button';b.onclick=f;return b};
const select=(label,choices,value)=>{const s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of choices){const o=el('option','',t);o.value=v;s.append(o)}s.value=value??choices[0]?.[0]??'';return s};
const field=(t,x)=>{const l=el('label','bingo-field',t);l.append(x);return l};
const fmt=v=>new Date(v).toLocaleString('fr-FR');
const icons={photo:'📷',video:'🎬',audio:'🎙️'};
export async function renderChallenges(root,{current,back,mode:initialMode}){
 let mode=initialMode||(Date.now()<Date.parse(CONFIG.departure)?'test':'real'),scope='individual',data,seq=0,busy=false,pending=null,active=null,lastProofs=[];
 const panel=el('section','challenge-panel'),header=el('div','plates-header'),status=el('p','hint'),body=el('div'),detail=el('section','challenge-detail'),list=el('div','challenge-grid');
 const modeSel=select('Mode de jeu',[['test','Simulation (XP séparés)'],['real','Voyage réel']],mode);
 const scopeSel=select('Participation',[['individual','Mon défi'],['family','Défi familial']],scope);
 const alive=()=>current()&&panel.isConnected;
 header.append(btn('← Jeux et défis',()=>{if(!busy&&(!pending||confirm('Quitter la tentative non confirmée ?')))back()}),el('h2','','Défis photo et vidéo'));
 const controls=el('div','challenge-filters');controls.append(field('Mode',modeSel),field('Participation',scopeSel));status.setAttribute('role','status');
 panel.append(header,controls,status,body);root.replaceChildren(panel);
 const err=e=>{const s=String(e?.code||'')+' '+String(e?.message||'');return /ACCESS_DENIED|MEDIA_DENIED|42501/.test(s)?'Accès ou média non autorisé.':/GAME_INVALID/.test(s)?'Preuve ou données non conformes.':'Opération non confirmée. Vérifie le réseau et la migration 0.9.10.'};
 modeSel.onchange=()=>{if(busy||pending){modeSel.value=mode;return}mode=modeSel.value;active=null;lastProofs=[];void load()};
 scopeSel.onchange=()=>{if(busy||pending){scopeSel.value=scope;return}scope=scopeSel.value;active=null;lastProofs=[];draw()};
 async function load(message='',reuse=false){
  const n=++seq;data=null;scopeSel.disabled=true;status.textContent='Chargement…';body.replaceChildren();
  try{const r=normalizeChallenges(await Auth.rpc('loulous_challenges_read',{p_mode:mode}));if(!alive()||n!==seq)return;data=r;scopeSel.disabled=false;status.textContent=message||(mode==='test'?'Simulation : aucun XP ne compte pour le voyage réel.':'Progression réelle synchronisée.');draw(reuse)}
  catch(e){if(alive()&&n===seq){status.textContent=err(e);body.replaceChildren(btn('Réessayer',()=>load(message,reuse)))}}
 }
 function preview(id,kind,container){
  container.replaceChildren(el('p','hint','Chargement du média privé…'));
  Auth.media(kind==='photo'?'read':'read_av',{id,...(kind==='photo'?{thumbnail:true}:{})}).then(r=>{
   if(!alive()||!container.isConnected)return;
   const node=el(kind==='photo'?'img':kind==='video'?'video':'audio','challenge-preview');
   if(kind==='photo')node.alt='Justificatif privé';else{node.controls=true;node.preload='metadata'}
   node.referrerPolicy='no-referrer';node.src=r.url;node.onerror=()=>{if(container.isConnected)container.replaceChildren(btn('Réessayer',()=>preview(id,kind,container)))};
   container.replaceChildren(node);
  }).catch(()=>{if(alive()&&container.isConnected)container.replaceChildren(btn('Média indisponible · Réessayer',()=>preview(id,kind,container)))});
 }
 function draw(reuse=false){
  if(!data||!alive())return;
  body.replaceChildren();detail.replaceChildren();list.replaceChildren();
  const stats=el('div','games-grid');
  for(const [name,value] of [['Mes XP défis',data.xp],['XP familiaux défis',data.family_xp],['Défis terminés',data.catalog.filter(c=>completion(data,c.code,scope)).length+' / '+data.catalog.length]]){
   const card=el('article','games-card');card.append(el('span','hint',name),el('strong','games-level',String(value)));stats.append(card)
  }
  const filters=el('div','challenge-filters'),query=el('input');query.type='search';query.placeholder='Rechercher un défi';query.setAttribute('aria-label','Rechercher un défi');
  const unique=k=>[...new Set(data.catalog.map(c=>c[k]))].sort((a,b)=>a.localeCompare(b,'fr')).map(v=>[v,v]);
  const category=select('Catégorie',[['','Toutes'],...unique('category')]),destination=select('Destination',[['','Toutes'],...unique('destination')]),difficulty=select('Difficulté',[['','Toutes'],...DIFFICULTIES.map(x=>[x,x])]),kind=select('Média',[['','Tous'],...Object.entries(KINDS)]),state=select('Progression',[['','Tous'],['todo','À réaliser'],['done','Terminés']]);
  filters.append(field('Recherche',query),field('Catégorie',category),field('Destination',destination),field('Difficulté',difficulty),field('Média',kind),field('Progression',state));
  const redraw=()=>{list.replaceChildren();for(const c of filtered(data,{scope,query:query.value,category:category.value,destination:destination.value,difficulty:difficulty.value,kind:kind.value,state:state.value})){
   const h=completion(data,c.code,scope),card=el('article','games-card challenge-card'),top=el('div','challenge-card-top');
   top.append(el('span','games-icon',icons[c.kind]),el('span','challenge-tag',h?'✓ Terminé':c.points+' XP'));
   card.append(top,el('h3','',c.title),el('p','hint',c.destination+' · '+c.difficulty),el('p','',c.goal),btn(h?'Voir le souvenir':'Relever le défi',()=>{if(!busy&&!pending)open(c,[])}));list.append(card)}
   if(!list.children.length)list.append(el('p','hint','Aucun défi correspondant.'))};
  for(const f of [category,destination,difficulty,kind,state])f.onchange=redraw;query.oninput=redraw;
  body.append(stats,el('p','hint','À l’arrêt uniquement. Respecte les accès, les personnes et la nature. Les preuves sont privées ; aucun original ni nouveau fichier n’est envoyé.'),detail,filters,list);redraw();
  if(reuse&&active){const c=data.catalog.find(x=>x.code===active);if(c)open(c,lastProofs)}
 }
 function open(c,initial){
  active=c.code;detail.replaceChildren();detail.hidden=false;
  detail.append(el('h3','',icons[c.kind]+' '+c.title),el('p','',c.goal),el('p','hint','Conseil : '+c.hint),el('p','hint',c.minimum+' à 5 justificatifs '+KINDS[c.kind].toLowerCase()+' · '+c.points+' XP maximum par registre'));
  const close=btn('Fermer la fiche',()=>{if(!busy&&!pending){active=null;detail.replaceChildren();detail.hidden=true}});detail.append(close);
  const old=completion(data,c.code,scope);
  if(old){detail.append(el('p','', 'Terminé par '+(old.own?'toi':old.author)+' · '+fmt(old.at)));if(old.note)detail.append(el('p','',old.note));
   if(old.own){if(Number.isFinite(old.accuracy))detail.append(el('p','hint','Position privée enregistrée · précision '+Math.round(old.accuracy)+' m.'));if(old.proof_count!=null&&old.proofs.length<old.proof_count)detail.append(el('p','hint','Une ou plusieurs preuves ont été retirées ou ne sont plus disponibles.'));for(const id of old.proofs){const prev=el('div');prev.append(btn('Voir mon média privé',()=>preview(id,c.kind,prev)));detail.append(prev)}}
   const same=suggestions(data,c,scope,initial);
   if(same.length){detail.append(el('p','hint','Réutiliser les mêmes médias ? Suggestions par type uniquement : vérifie que le contenu répond au nouveau défi.'));for(const next of same.slice(0,6))detail.append(btn(next.title,()=>open(next,initial)))}
   detail.scrollIntoView?.({block:'nearest'});return;
  }
  if(!data.media_allowed){detail.append(el('p','hint','Accès aux médias suspendu.'));return}
  const media=data.media.filter(m=>m.kind===c.kind),chosen=[...new Set(initial)].filter(id=>media.some(m=>m.id===id)).slice(0,5);
  if(!media.length){detail.append(el('p','hint','Importe d’abord un média compressé dans Photos → Photos ou Vidéos et audio, puis reviens ici.'),btn('Actualiser mes médias',()=>load('',true)));return}
  const picker=select('Justificatif',[['','Choisir un média privé'],...media.map(m=>[m.id,fmt(m.at)+' · '+Math.round(m.bytes/1024)+' Ko'])]);
  const show=el('div'),selected=el('div','challenge-selected'),note=el('textarea');note.maxLength=1000;note.placeholder='Anecdote (facultative)';
  const gpsText=el('span','hint','Position non ajoutée.');let gps=null,gpsVersion=0;
  const check=el('input');check.type='checkbox';const confirmLine=field('Je confirme que les médias répondent au défi.',check);
  const add=btn('Ajouter le média',()=>{if(!busy&&!pending&&picker.value&&!chosen.includes(picker.value)&&chosen.length<5){chosen.push(picker.value);renderSelected()}});
  const look=btn('Aperçu du média choisi',()=>{if(!busy&&!pending&&picker.value)preview(picker.value,c.kind,show)});
  const locate=btn('Ajouter ma position GPS actuelle',()=>{if(busy||pending)return;const version=++gpsVersion;if(!navigator.geolocation){gpsText.textContent='GPS indisponible.';return}gpsText.textContent='Recherche GPS…';navigator.geolocation.getCurrentPosition(p=>{if(!alive()||!detail.contains(gpsText)||busy||pending||version!==gpsVersion)return;try{gps=coords(p);gpsText.textContent='Position privée enregistrée · précision '+Math.round(gps.p_accuracy)+' m.'}catch{gpsText.textContent='Position indisponible.'}},()=>{if(alive()&&version===gpsVersion&&!pending)gpsText.textContent='GPS indisponible.'},{timeout:12000,maximumAge:0,enableHighAccuracy:true})});
  const removeGps=btn('Retirer la position',()=>{gpsVersion++;gps=null;gpsText.textContent='Position non ajoutée.'});
  const submit=btn('Valider le défi',async()=>{
   if(busy||!alive())return;
   if(!pending){if(!check.checked||!compatible(data,c,chosen))return;if(mode==='real'&&!confirm('Enregistrer ce défi dans la progression réelle ?'))return;
    pending={p_mode:mode,p_scope:scope,p_challenge:c.code,p_operation:crypto.randomUUID(),p_media:[...chosen],p_note:note.value,...(gps||{})};}
   busy=true;status.textContent='Validation serveur…';syncControls();
   try{const r=await Auth.rpc('loulous_challenges_submit',pending);if(!alive())return;if(!Number.isInteger(r.personal)||!Number.isInteger(r.family))throw Error('GAME_INVALID');
    lastProofs=[...pending.p_media];pending=null;busy=false;modeSel.disabled=scopeSel.disabled=false;
    await load(r.already?'Défi déjà terminé : aucun nouvel XP.':'Défi confirmé · +'+r.personal+' XP personnels · +'+r.family+' XP familiaux.',true);
   }catch(e){if(alive()){busy=false;status.textContent=err(e)+' Réessaie la même opération ou abandonne pour actualiser.';syncControls()}}
  });
  const abandon=btn('Abandonner la tentative et actualiser',()=>{if(!busy&&confirm('Actualiser avant toute nouvelle validation ?')){pending=null;modeSel.disabled=scopeSel.disabled=false;void load('',true)}});
  function syncControls(){const locked=busy||!!pending;modeSel.disabled=scopeSel.disabled=locked;for(const x of [picker,add,look,note,check,locate,removeGps,close,...selected.querySelectorAll('button')])x.disabled=locked;submit.disabled=busy||(!pending&&(!check.checked||!compatible(data,c,chosen)));submit.textContent=pending?'Réessayer la validation':'Valider le défi';abandon.hidden=!pending;abandon.disabled=busy}
  function renderSelected(){selected.replaceChildren(el('p','hint',chosen.length+' / 5 médias sélectionnés'));for(const id of chosen){const m=media.find(x=>x.id===id),row=el('div','games-member'),prev=el('div');row.append(el('span','',fmt(m.at)),btn('Aperçu',()=>preview(id,c.kind,prev)),btn('Retirer',()=>{if(!busy&&!pending){chosen.splice(chosen.indexOf(id),1);renderSelected()}}));selected.append(row,prev)}syncControls()}
  check.onchange=syncControls;
  detail.append(field('Médias privés compressés · 100 derniers par type',picker),add,look,show,selected,field('Anecdote privée',note),locate,removeGps,gpsText,confirmLine,submit,abandon);renderSelected();detail.scrollIntoView?.({block:'nearest'});
 }
 await load();
}
