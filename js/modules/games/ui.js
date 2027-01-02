import {Auth} from '../../services/auth.js?v=0.9.12';
import {create} from '../../utils/dom.js?v=0.9.12';
import {GAMES,normalizeDashboard} from './model.js?v=0.9.12';
import {renderBingo} from './bingo-ui.js?v=0.9.12';
import {renderPlates} from './plates-ui.js?v=0.9.12';
import {renderChallenges} from './challenges-ui.js?v=0.9.12';
import {renderQuests} from './quests-ui.js?v=0.9.12';
import {renderCulture,disposeCulture} from './culture-ui.js?v=0.9.12';
import {renderQuiz,disposeQuiz} from './quiz-ui.js?v=0.9.12';
import {renderRewards,disposeRewards} from './rewards-ui.js?v=0.9.12';
import {renderPlayers,disposePlayers} from './players-ui.js?v=0.9.12';
import {renderStudio,disposeStudio} from './studio-ui.js?v=0.9.12';
import {renderGamePack,disposeOfflineGames} from './offline-ui.js?v=0.9.12';
import {CONFIG} from '../../config.js?v=0.9.12';
import {loadPlan} from '../../services/plan.js?v=0.9.12';
let generation=0;
export function disposeGames(){generation++;disposeCulture();disposeQuiz();disposeRewards();disposePlayers();disposeStudio();disposeOfflineGames()}
const button=(text,action)=>{const b=create('button','btn outline',text);b.type='button';b.onclick=action;return b};
function meter(title,p){
 const card=create('article','games-card');const bar=create('progress');bar.max=100;bar.value=p.percent;bar.setAttribute('aria-label',title);
 card.append(create('h3','',title),create('strong','games-level','Niveau '+p.level+' / 20'),create('p','',p.xp+' XP'),bar,create('p','hint',p.next===null?'Niveau maximum':p.remaining+' XP avant le niveau suivant'));return card;
}
function errorText(e){return e?.code==='ACCESS_DENIED'?'Accès aux jeux non autorisé ou suspendu.':e?.code==='GAME_CONFLICT'?'Les réglages ont changé. Actualise avant de réessayer.':'Impossible de charger ou enregistrer les jeux. Vérifie le réseau et la migration 0.9.12.'}
export async function renderGames(box,admin=false){
 const stamp=++generation;const current=()=>stamp===generation&&box.isConnected;
 const panel=create('section','games-panel');const heading=create('h2','',admin?'Administration des jeux':'Jeux et défis');
 const status=create('p','hint','Chargement des droits…');status.setAttribute('role','status');
 const body=create('div','games-body');panel.append(heading,status,body);box.append(panel);
 const refresh=()=>{if(current()){box.replaceChildren();void renderGames(box,admin)}};
 try{
  const data=await Auth.rpc(admin?'loulous_games_admin':'loulous_games_dashboard');if(!current())return;
  status.textContent='';
  if(!admin){
   const d=normalizeDashboard(data);status.textContent='La chasse aux plaques, les bingos, les défis photo et vidéo, les chasses aux trésors, le carnet cinéma et les quiz américains sont disponibles. Aucun point de test ne compte dans la progression réelle.';
   const meters=create('div','games-grid');meters.append(meter('Mon exploration',d.personal),meter('Progression familiale',d.family));body.append(meters);
   const test=create('p','hint','Simulation · '+d.test.xp+' XP (séparés du voyage réel).');body.append(test);
   const rewards=create('article','games-card');rewards.append(create('h3','','Badges, trophées et passeports'),create('p','','Tes récompenses personnelles et les souvenirs collectifs des Loulous.'),button('Ouvrir mes récompenses',()=>{if(current()){const gameStamp=++generation;box.replaceChildren();void renderRewards(box,{current:()=>gameStamp===generation&&box.isConnected,back:()=>{if(gameStamp===generation){disposeRewards();box.replaceChildren();void renderGames(box,false)}}})}}));body.append(rewards);
   const players=create('article','games-card');players.append(create('h3','','Les Loulous · Joueurs et équipes'),create('p','','Profils, records, classements volontaires, équipes et objectifs.'),button('Ouvrir les joueurs et équipes',()=>{if(current()){const gameStamp=++generation;box.replaceChildren();void renderPlayers(box,{current:()=>gameStamp===generation&&box.isConnected,back:()=>{if(gameStamp===generation){disposePlayers();box.replaceChildren();void renderGames(box,false)}}})}}));body.append(players);
   const pack=create('article','games-card');pack.append(create('h3','','Jeux hors connexion'),create('p','','Prépare la prochaine étape, joue en mode avion et synchronise tes découvertes.'),button('Préparer ou synchroniser mes jeux',async()=>{try{const actor=await Auth.user();if(!current())return;const gameStamp=++generation;box.replaceChildren();void renderGamePack(box,{uid:actor.id,current:()=>gameStamp===generation&&box.isConnected,back:()=>{if(gameStamp===generation){disposeOfflineGames();box.replaceChildren();void renderGames(box,false)}},initialMode:Date.now()<Date.parse(CONFIG.departure)?'test':'real',allowed:d.games.filter(g=>g.allowed).map(g=>g.code),api:{plan:loadPlan,pack:(m,s,g,d)=>Auth.rpc('loulous_games_pack',{p_mode:m,p_scope:s,p_games:g,p_destination:d}),check:id=>Auth.rpc('loulous_games_pack_check',{p_pack:id}),sync:(id,op)=>Auth.rpc('loulous_games_sync',{p_pack:id,p_operation:op.id,p_game:op.game,p_captured:op.captured,p_payload:op.payload})}})}catch{if(current())status.textContent='Session à vérifier.'}}));body.append(pack);
   const grid=create('div','games-grid');for(const g of d.games){if(!g.allowed)continue;const c=create('article','games-card');c.append(create('span','games-icon',g.icon),create('h3','',g.name),create('p','',g.description),['plates','bingo','photo','quests','culture','quiz'].includes(g.code)?button(g.code==='plates'?'Jouer · Chasse aux plaques':g.code==='bingo'?'Jouer · Bingos américains':g.code==='photo'?'Jouer · Défis photo et vidéo':g.code==='quests'?'Jouer · Chasses aux trésors':g.code==='culture'?'Explorer · Cinéma et culture':'Jouer · Quiz américains',()=>{if(current()){const gameStamp=++generation;box.replaceChildren();void (g.code==='plates'?renderPlates:g.code==='bingo'?renderBingo:g.code==='photo'?renderChallenges:g.code==='quests'?renderQuests:g.code==='culture'?renderCulture:renderQuiz)(box,{current:()=>gameStamp===generation&&box.isConnected,back:()=>{if(gameStamp===generation){disposeCulture();disposeQuiz();disposeRewards();box.replaceChildren();void renderGames(box,false)}}})}}):create('p','hint','Disponible à partir de la v'+g.release));grid.append(c)}
   if(!grid.children.length)grid.append(create('p','hint','Aucun jeu actuellement autorisé.'));body.append(grid);
  }else{
   if(!Array.isArray(data.games)||!Array.isArray(data.members)||!Number.isInteger(data.revision))throw Error('GAME_INVALID');
   status.textContent=data.paused?'Le module est suspendu dans Modules. Les permissions individuelles restent configurables.':'Active ou suspends les catégories et les accès individuels.';
   const studio=create('article','games-card');studio.append(create('h3','','Game Studio'),create('p','','Bibliothèque, imports JSON/CSV et nettoyage de la simulation.'),button('Ouvrir Game Studio',()=>{if(current()){const gameStamp=++generation;box.replaceChildren();void renderStudio(box,{current:()=>gameStamp===generation&&box.isConnected,back:()=>{if(gameStamp===generation){disposeStudio();box.replaceChildren();void renderGames(box,true)}}})}}));body.append(studio);
   const controls=[];let busy=false;
   const update=async(game,member,allowed)=>{if(busy||!current())return;busy=true;controls.forEach(b=>b.disabled=true);status.textContent='Enregistrement…';try{await Auth.rpc('loulous_games_configure',{p_game:game,p_member:member,p_allowed:allowed,p_revision:data.revision});refresh()}catch(e){if(current()){status.textContent=errorText(e);controls.forEach(b=>b.disabled=false);busy=false}}};
   const grid=create('div','games-grid');
   for(const g of GAMES){const row=data.games.find(x=>x.code===g.code);if(!row||typeof row.enabled!=='boolean')throw Error('GAME_INVALID');const card=create('article','games-card');card.append(create('h3','',g.name),create('p','hint',row.enabled?'Catégorie activée':'Catégorie suspendue'));const b=button(row.enabled?'Suspendre la catégorie':'Activer la catégorie',()=>update(g.code,null,!row.enabled));controls.push(b);card.append(b);
    for(const m of data.members){if(!Array.isArray(m.denied)||typeof m.id!=='string')throw Error('GAME_INVALID');const allowed=!m.denied.includes(g.code);const line=create('div','games-member');line.append(create('span','',m.name));const perm=button(allowed?'Accès autorisé':'Accès refusé',()=>update(g.code,m.id,!allowed));perm.setAttribute('aria-label',g.name+' · '+m.name+' · '+(allowed?'retirer':'autoriser')+' l’accès');controls.push(perm);line.append(perm);card.append(line)}grid.append(card)
   }body.append(grid);
   const audit=create('details','games-card');audit.append(create('summary','','Historique des changements'));for(const a of data.audit||[]){const g=GAMES.find(x=>x.code===a.game);const member=data.members.find(m=>m.id===a.member);audit.append(create('p','hint',new Date(a.at).toLocaleString('fr-FR')+' · '+(g?.name||a.game)+' · '+(a.member?(member?.name||'Ancien membre'):'Tous')+' · '+(a.allowed?'autorisé':'suspendu')))}body.append(audit);
  }
  body.append(button('Actualiser',refresh));
 }catch(e){if(current()){status.textContent=errorText(e);body.replaceChildren(button('Réessayer',refresh))}}
}
