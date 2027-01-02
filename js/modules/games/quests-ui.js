import {Auth} from '../../services/auth.js?v=0.9.10';
import {create as el} from '../../utils/dom.js?v=0.9.10';
import {CONFIG} from '../../config.js?v=0.9.10';
import {coords} from './plates-model.js?v=0.9.10';
import {DIFFICULTIES,normalizeQuests,filterQuests,resultMessage} from './quests-model.js?v=0.9.10';
const btn=(t,f)=>{const b=el('button','btn outline',t);b.type='button';b.onclick=f;return b};
const select=(label,choices,value)=>{const s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of choices){const o=el('option','',t);o.value=v;s.append(o)}s.value=value??choices[0]?.[0]??'';return s};
const field=(t,x)=>{const l=el('label','bingo-field',t);l.append(x);return l};
function progress(q){const bar=el('progress');bar.max=q.total;bar.value=q.done;bar.setAttribute('aria-label','Étapes validées');return bar}
export async function renderQuests(root,{current,back,mode:initialMode}){
 let mode=initialMode||(Date.now()<Date.parse(CONFIG.departure)?'test':'real'),scope='individual',data=null,active=null,busy=false,pending=null,seq=0;
 const panel=el('section','quest-panel'),header=el('div','plates-header'),status=el('p','hint'),body=el('div'),detail=el('section','quest-detail'),list=el('div','challenge-grid');
 const modeSel=select('Mode de jeu',[['test','Simulation (XP séparés)'],['real','Voyage réel']],mode),scopeSel=select('Participation',[['individual','Mon aventure'],['family','Aventure familiale']],scope);
 const alive=()=>current()&&panel.isConnected;
 header.append(btn('← Jeux et défis',()=>{if(!busy&&(!pending||confirm('Quitter la tentative non confirmée ?')))back()}),el('h2','','Les chasses aux trésors'));
 const options=el('div','challenge-filters');options.append(field('Mode',modeSel),field('Participation',scopeSel));status.setAttribute('role','status');
 panel.append(header,options,status,body);root.replaceChildren(panel);
 const explain=e=>{const s=String(e?.code||'')+' '+String(e?.message||'');if(/ACCESS_DENIED|42501/.test(s))return 'Accès suspendu ou interdit.';if(/GAME_CONFLICT/.test(s))return 'La progression a changé sur un autre appareil. Actualise.';if(/QUEST_RATE/.test(s))return 'Trop de tentatives. Patiente une minute.';if(/QUEST_PAUSED/.test(s))return 'Cette aventure est en pause.';if(/QUEST_HINTS/.test(s))return 'Tous les indices sont révélés.';if(/GAME_INVALID/.test(s))return 'Données non valides.';return 'Opération non confirmée. Vérifie le réseau et la migration 0.9.10.'};
 modeSel.onchange=()=>{if(busy||pending){modeSel.value=mode;return}mode=modeSel.value;active=null;void load()};
 scopeSel.onchange=()=>{if(busy||pending){scopeSel.value=scope;return}scope=scopeSel.value;active=null;void load()};
 async function load(message=''){
  const n=++seq;data=null;busy=true;modeSel.disabled=scopeSel.disabled=true;status.textContent='Chargement…';body.replaceChildren();
  try{const r=normalizeQuests(await Auth.rpc('loulous_quests_read',{p_mode:mode,p_scope:scope}));if(!alive()||n!==seq)return;data=r;status.textContent=message||(mode==='test'?'Simulation : aucun XP ne compte pour le voyage réel.':'Progression réelle synchronisée.');draw()}
  catch(e){if(alive()&&n===seq){status.textContent=explain(e);body.replaceChildren(btn('Réessayer',()=>load(message)))}}
  finally{if(alive()&&n===seq){busy=false;modeSel.disabled=scopeSel.disabled=false}}
 }
 function draw(){
  if(!data||!alive())return;
  body.replaceChildren();detail.replaceChildren();list.replaceChildren();
  const stats=el('div','games-grid');
  for(const [name,value] of [['Mes XP aventures',data.xp],['XP familiaux aventures',data.family_xp],['Aventures terminées',data.catalog.filter(q=>q.finished).length+' / '+data.catalog.length]]){const card=el('article','games-card');card.append(el('span','hint',name),el('strong','games-level',String(value)));stats.append(card)}
  const filters=el('div','challenge-filters'),query=el('input');query.type='search';query.placeholder='Rechercher une aventure';query.setAttribute('aria-label','Rechercher une aventure');
  const destination=select('Destination',[['','Toutes'],...[...new Set(data.catalog.map(q=>q.destination))].sort((a,b)=>a.localeCompare(b,'fr')).map(v=>[v,v])]),difficulty=select('Difficulté',[['','Toutes'],...DIFFICULTIES.map(x=>[x,x])]),state=select('Progression',[['','Toutes'],['todo','À explorer'],['paused','En pause'],['done','Terminées']]);
  filters.append(field('Recherche',query),field('Destination',destination),field('Difficulté',difficulty),field('Progression',state));
  const redraw=()=>{list.replaceChildren();for(const q of filterQuests(data,{query:query.value,destination:destination.value,difficulty:difficulty.value,state:state.value})){
   const card=el('article','games-card challenge-card'),top=el('div','challenge-card-top');top.append(el('span','games-icon','🧭'),el('span','challenge-tag',q.finished?'✓ Terminée':q.paused?'En pause':q.done+' / '+q.total));
   card.append(top,el('h3','',q.title),el('p','hint',q.destination+' · '+q.difficulty),el('p','',q.description),progress(q),btn(q.finished?'Voir le carnet':q.done||q.paused?'Continuer':'Ouvrir l’aventure',()=>{if(!busy&&!pending)open(q)}));list.append(card)}
   if(!list.children.length)list.append(el('p','hint','Aucune aventure correspondante.'))};
  for(const f of [destination,difficulty,state])f.onchange=redraw;query.oninput=redraw;
  body.append(stats,el('p','hint','Joue uniquement à l’arrêt et dans un lieu public autorisé. Aucun déplacement supplémentaire n’est nécessaire. Les positions GPS sont évaluées en zone approximative et ne sont pas conservées.'),detail,filters,list);redraw();
  if(active){const q=data.catalog.find(x=>x.code===active);if(q)open(q)}
 }
 function open(q){
  active=q.code;detail.replaceChildren();
  const head=el('div','plates-header'),close=btn('Fermer la fiche',()=>{if(!busy&&!pending){active=null;detail.replaceChildren()}});
  head.append(el('h3','',q.title),close);detail.append(head,el('p','hint',q.destination+' · '+q.difficulty),progress(q),el('p','hint',q.done+' / '+q.total+' étapes validées'));
  if(q.history.length){const h=el('details','games-card');h.append(el('summary','','Carnet des étapes validées'));for(const m of q.history)h.append(el('p','hint','✓ '+m.title+' · '+m.author+' · '+({gps:'GPS',manual:'Manuel',answer:'Énigme',simulate:'Simulation'}[m.method]||'Validé')+' · '+new Date(m.at).toLocaleString('fr-FR')));detail.append(h)}
  if(q.finished){detail.append(el('h3','','🏆 Aventure terminée !'),el('p','hint','Les récompenses ont été confirmées par le serveur.'));return}
  const s=q.current,controls=[],actions=el('div','quest-actions');
  const track=(t,f)=>{const b=btn(t,f);controls.push(b);return b};
  const retry=btn('Réessayer la même opération',()=>{if(!busy&&pending)void send()});retry.hidden=true;
  const abandon=btn('Abandonner la tentative et actualiser',()=>{if(!busy&&confirm('Vérifier la progression sur le serveur avant de rejouer ?')){pending=null;void load()}});abandon.hidden=true;
  function sync(){
   const locked=busy||!!pending;modeSel.disabled=scopeSel.disabled=locked;close.disabled=locked;controls.forEach(x=>x.disabled=locked);retry.hidden=abandon.hidden=!pending;retry.disabled=abandon.disabled=busy;
  }
  function start(action,args={}){
   if(busy||pending||!alive())return;
   if(mode==='real'&&!confirm('Confirmer cette opération dans le voyage réel ?'))return;
   pending={p_mode:mode,p_scope:scope,p_quest:q.code,p_pos:s.pos,p_action:action,p_operation:crypto.randomUUID(),...args};void send();
  }
  async function send(){
   if(!alive()||busy||!pending)return;
   busy=true;status.textContent='Vérification serveur…';sync();
   try{const r=await Auth.rpc('loulous_quests_action',pending);if(!alive())return;const msg=resultMessage(r);pending=null;busy=false;await load(msg)}
   catch(e){if(alive()){busy=false;status.textContent=explain(e)+' Réessaie la même opération ou actualise.';sync()}}
  }
  if(q.paused){detail.append(el('p','','Aventure en pause.'),track('Reprendre',()=>start('resume')),retry,abandon);return}
  detail.append(el('h4','',s.secret?'🔓 Mission secrète déverrouillée · '+s.title:'Étape '+s.pos+' · '+s.title),el('p','',s.prompt));
  if(s.kind==='answer'){
   const answer=el('input');answer.type='text';answer.maxLength=200;answer.placeholder='Ta réponse';answer.setAttribute('aria-label','Réponse à l’énigme');controls.push(answer);
   actions.append(field('Réponse',answer),track('Vérifier la réponse',()=>{if(answer.value.trim())start('answer',{p_answer:answer.value})}));
   answer.onkeydown=e=>{if(e.key==='Enter'&&answer.value.trim()){e.preventDefault();start('answer',{p_answer:answer.value})}};
  }else if(s.kind==='gps'){
   const gps=track('Vérifier ma présence GPS',()=>{
    if(busy||pending)return;if(!navigator.geolocation){status.textContent='GPS indisponible.';return}
    busy=true;sync();status.textContent='Recherche GPS…';
    navigator.geolocation.getCurrentPosition(p=>{if(!alive())return;busy=false;sync();try{const c=coords(p);if(c.p_accuracy>1000){status.textContent='Signal GPS trop imprécis.';return}start('gps',c)}catch{status.textContent='Position indisponible.'}},
    ()=>{if(alive()){busy=false;sync();status.textContent='GPS indisponible ou refusé. Validation manuelle possible.'}},{enableHighAccuracy:true,maximumAge:0,timeout:15000});
   });
   actions.append(el('p','hint','Zone approximative : '+s.radius/1000+' km autour du centre de la ville. GPS précis à 100 m maximum. Les coordonnées ne sont pas conservées.'),gps,track('Confirmer manuellement ma présence (10 XP)',()=>{if(confirm('Je confirme être dans la zone, à l’arrêt et dans un lieu autorisé.'))start('manual')}));
   if(mode==='test')actions.append(track('Simuler ma présence (test uniquement)',()=>start('simulate')));
  }else actions.append(track('Confirmer l’observation',()=>{if(confirm('Je confirme avoir accompli la mission depuis un lieu autorisé.'))start('manual')}));
  const hints=el('div','quest-hints');for(const [i,h] of s.hints.entries())hints.append(el('p','hint','Indice '+(i+1)+' : '+h));
  if(s.hints.length<s.hint_total)hints.append(track('Révéler l’indice '+(s.hints.length+1),()=>{if(confirm('Révéler cet indice supprime le bonus « sans indice » pour cette aventure.'))start('hint')}));
  detail.append(actions,hints,track('Mettre en pause',()=>start('pause')),retry,abandon);
  detail.scrollIntoView?.({block:'nearest'});
 }
 await load();
}
