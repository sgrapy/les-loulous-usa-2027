import {Auth} from '../../services/auth.js?v=0.9.11';
import {create as el} from '../../utils/dom.js?v=0.9.11';
import {CONFIG} from '../../config.js?v=0.9.11';
import {EMBLEMS,GAME_NAMES,normalizePlayers,goalPercent,goalStatus,suggestions,addDays} from './players-model.js?v=0.9.11';
let disposal=()=>{};
export function disposePlayers(){disposal();disposal=()=>{}}
const btn=(t,f)=>{const b=el('button','btn outline',t);b.type='button';b.onclick=f;return b};
const select=(label,choices,value)=>{const s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of choices){const o=el('option','',t);o.value=v;s.append(o)}s.value=value;return s};
const input=(label,type,value='',max)=>{const i=el('input');i.type=type;i.value=value;i.setAttribute('aria-label',label);if(max)i.maxLength=max;return i};
const label=(t,i)=>{const l=el('label','players-field');l.append(el('span','',t),i);return l};
const bar=(v,max=100)=>{const p=el('progress');p.max=max;p.value=v;return p};
const check=(t,v)=>{const i=el('input');i.type='checkbox';i.checked=v;return {i,node:label(t,i)}};
const gameChoices=d=>[['all',GAME_NAMES.all],...d.games.map(g=>[g,GAME_NAMES[g]])];
const emblems=Object.entries(EMBLEMS).map(([v,t])=>[v,t]);
export async function renderPlayers(root,{current,back,mode:initialMode}){
 disposePlayers();let closed=false,busy=false,seq=0,data=null,mode=initialMode||(Date.now()<Date.parse(CONFIG.departure)?'test':'real'),period='all',game='all',rankingMetric='xp',tab='profiles',goalDraft=null,teamDraft=null;
 const panel=el('section','players-panel'),head=el('div','plates-header'),status=el('p','hint'),body=el('div','players-body'),modeSelect=select('Mode des joueurs',[['test','Simulation'],['real','Voyage réel']],mode);
 const alive=()=>!closed&&current()&&panel.isConnected;disposal=()=>{closed=true;seq++};
 head.append(btn('← Jeux et défis',()=>{if(!busy){disposePlayers();back()}}),el('h2','','Les Loulous · Joueurs et équipes'));
 panel.append(head,modeSelect,status,body);root.replaceChildren(panel);status.setAttribute('role','status');
 modeSelect.onchange=()=>{if(!busy){mode=modeSelect.value;goalDraft=teamDraft=null;void load()}};
 async function load(){
  const n=++seq;busy=true;modeSelect.disabled=true;status.textContent='Chargement…';body.replaceChildren();
  try{const r=normalizePlayers(await Auth.rpc('loulous_players_read',{p_mode:mode,p_period:period,p_game:game,p_metric:rankingMetric}),mode,period,game,rankingMetric);if(!alive()||n!==seq)return;data=r;busy=false;modeSelect.disabled=false;status.textContent=mode==='test'?'Simulation · scores, équipes et objectifs distincts du voyage réel.':'Voyage réel · données confirmées.';draw()}
  catch(e){if(alive()&&n===seq){busy=false;modeSelect.disabled=false;status.textContent='Joueurs indisponibles. Vérifie le réseau, les droits et la migration 0.9.11.';body.replaceChildren(btn('Réessayer',load),btn('Réinitialiser les filtres',()=>{period='all';game='all';rankingMetric='xp';void load()}))}}
 }
 async function write(fn,args,onSuccess){
  if(busy||!alive())return;busy=true;modeSelect.disabled=true;status.textContent='Enregistrement…';const n=++seq;
  try{await Auth.rpc(fn,args);if(alive()&&seq===n){onSuccess?.();await load()}}
  catch(e){if(alive()&&seq===n){busy=false;modeSelect.disabled=false;status.textContent='Opération non confirmée (droits, équipe complète, conflit ou réseau). Réessaie ou actualise.'}}
 }
 function profileCard(name,em,s){
  const card=el('article','games-card player-card');card.append(el('span','player-emblem',EMBLEMS[em]),el('h3','',name),el('p','',s.title),el('strong','games-level','Niveau '+s.level+' · '+s.xp+' XP'),bar(s.percent),el('p','hint',s.awards+' récompenses créditées'));
  const detail=el('details','player-detail');detail.append(el('summary','','Progression et records'));
  for(const [k,l] of [['xp_day','Meilleur XP en une journée'],['awards_day','Plus de récompenses en une journée'],['plates_day','Plus de récompenses plaques en une journée']])detail.append(el('p','',l+' : '+s.records[k]));
  const max=Math.max(1,...s.categories.map(c=>c.xp));for(const c of s.categories)detail.append(el('p','hint',GAME_NAMES[c.game]+' · '+c.xp+' XP'),bar(c.xp,max));
  if(s.days.length){const timeline=el('div','player-days');const m=Math.max(1,...s.days.map(x=>x.xp));for(const d of s.days){const line=el('div','player-day');line.append(el('span','',d.day),bar(d.xp,m),el('span','',d.xp+' XP'));timeline.append(line)}detail.append(el('h4','','Derniers jours avec activité'),timeline)}
  card.append(detail);return card;
 }
 function profiles(){
  const grid=el('div','games-grid');grid.append(profileCard(data.prefs.nickname||'Mon profil',data.prefs.emblem,data.mine),profileCard('Les Loulous · Famille','star',data.family));for(const p of data.profiles)grid.append(profileCard(p.name,p.emblem,p.summary));body.append(grid);
  const c=el('article','games-card'),name=input('Pseudo','text',data.prefs.nickname,40),em=select('Emblème',emblems,data.prefs.emblem),share=check('Partager mon profil détaillé aux voyageurs',data.prefs.share_profile);
  c.append(el('h3','','Mes préférences'),label('Pseudo (facultatif)',name),label('Emblème',em),share.node,el('h4','','Participer aux classements'));
  const checks=gameChoices(data).map(([g,t])=>({g,...check(t,data.prefs.rank_games.includes(g))}));checks.forEach(x=>c.append(x.node));
  c.append(el('p','hint','Les profils et classements sont indépendants. Tes choix s’appliquent aux deux modes. Les visiteurs n’ont pas accès.'),btn('Enregistrer mes préférences',()=>write('loulous_player_preferences',{p_nickname:name.value.trim(),p_emblem:em.value,p_share:share.i.checked,p_rank:[...data.prefs.rank_games.filter(g=>!checks.some(x=>x.g===g)),...checks.filter(x=>x.i.checked).map(x=>x.g)]})));body.append(c);
 }
 function ranking(){
  const c=el('article','games-card'),sel=select('Catégorie du classement',gameChoices(data),game),per=select('Période',[['all','Cumul'],['today','Aujourd’hui'],['week','Cette semaine']],period),metric=select('Mesure du classement',[['xp','XP'],['awards','Récompenses créditées']],rankingMetric);
  const change=()=>{if(!busy){game=sel.value;period=per.value;rankingMetric=metric.value;void load()}};sel.onchange=per.onchange=metric.onchange=change;c.append(el('h3','','Classement volontaire'),sel,per,metric,el('p','hint','Seuls les voyageurs inscrits à ce classement sont affichés. Les ex æquo ont le même rang. Jour et semaine : heure du Pacifique.'));
  for(const r of data.ranking){const line=el('div','player-rank');line.append(el('strong','','#'+r.rank),el('span','',EMBLEMS[r.emblem]+' '+r.name+(r.mine?' (moi)':'')),el('strong','',r.score+(rankingMetric==='xp'?' XP':' récompenses')));c.append(line)}
  if(!data.ranking.length)c.append(el('p','hint','Aucun participant volontaire pour ce classement.'));body.append(c);
 }
 function teamAction(t,action){
  if(action==='join'&&!confirm('Rejoindre cette équipe ? Tes XP gagnés pendant ta participation contribueront à son score, visible par les membres.'))return;
  if(action==='archive'&&!confirm('Archiver cette équipe et terminer les participations ?'))return;
  if(action==='leave'&&!confirm('Quitter cette équipe ? Le score déjà contribué reste dans son historique.'))return;
  void write('loulous_team_action',{p_id:t.id,p_action:action,p_mode:mode});
 }
 function teams(){
  const c=el('article','games-card');c.append(el('h3','','Créer une équipe'),el('p','hint','Équipes de 2 à 4 joueurs. Rejoins volontairement une équipe ; une seule équipe compatible par catégorie à la fois. Les XP existants ne sont pas transférés.'));
  teamDraft??={id:crypto.randomUUID(),name:'',game:'all',emblem:'compass',capacity:2};
  const d=teamDraft,n=input('Nom de l’équipe','text',d.name,40),g=select('Jeu',gameChoices(data),d.game),em=select('Emblème',emblems,d.emblem),cap=select('Capacité',[['2','2 voyageurs'],['3','3 voyageurs'],['4','4 voyageurs']],String(d.capacity));
  c.append(label('Nom',n),label('Catégorie',g),label('Emblème',em),label('Capacité',cap),btn('Créer et rejoindre',()=>{Object.assign(d,{name:n.value.trim(),game:g.value,emblem:em.value,capacity:Number(cap.value)});if(!d.name){status.textContent='Indique un nom.';return}if(!confirm('Créer et rejoindre cette équipe ? Tes futurs XP contribueront à son score.'))return;void write('loulous_team_action',{p_id:d.id,p_action:'create',p_mode:mode,p_name:d.name,p_game:d.game,p_emblem:d.emblem,p_capacity:d.capacity},()=>{teamDraft=null})}));body.append(c);
  const grid=el('div','games-grid');for(const t of data.teams){const card=el('article','games-card');card.append(el('h3','',EMBLEMS[t.emblem]+' '+t.name),el('p','hint',GAME_NAMES[t.game]+' · '+(t.archived?'Archivée':t.count+'/'+t.capacity+' joueurs')),el('p','',t.xp===null?'Score réservé à l’équipe':t.xp+' XP d’équipe'));if(t.members.length)card.append(el('p','',t.members.join(' · ')));if(!t.archived){if(t.mine)card.append(btn('Quitter',()=>teamAction(t,'leave')));else if(t.count<t.capacity)card.append(btn('Rejoindre',()=>teamAction(t,'join')));if(t.owner)card.append(btn('Archiver',()=>teamAction(t,'archive')))}grid.append(card)}if(!data.teams.length)grid.append(el('p','hint','Aucune équipe pour ce mode.'));body.append(grid);
 }
 function goals(){
  const c=el('article','games-card');c.append(el('h3','','Suggestions personnalisables'),el('p','hint','Propositions calculées à partir des catégories les moins explorées. Tu peux modifier le jeu, la période et le seuil.'));
  for(const s of suggestions(data))c.append(btn(s.title,()=>{goalDraft={...s,id:crypto.randomUUID()};draw()}));body.append(c);
  goalDraft??={id:crypto.randomUUID(),title:'',scope:'family',game:'all',metric:'xp',target:100,starts:data.today,ends:data.today};
  const d=goalDraft,form=el('article','games-card'),title=input('Titre','text',d.title,80),scope=select('Portée',[['family','Famille'],['individual','Personnel']],d.scope),g=select('Catégorie',gameChoices(data),d.game),metric=select('Mesure',[['xp','XP'],['awards','Récompenses créditées']],d.metric),target=input('Cible','number',String(d.target)),start=input('Début','date',d.starts),end=input('Fin','date',d.ends);
  target.min=1;target.max=100000;target.step=1;
  form.append(el('h3','',d.edit?'Modifier un objectif':'Nouvel objectif'),label('Titre',title),label('Portée',scope),label('Catégorie',g),label('Mesure',metric),label('Cible',target),label('Début (heure du Pacifique)',start),label('Fin incluse',end),btn('Aujourd’hui',()=>{start.value=end.value=data.today}),btn('7 jours',()=>{start.value=data.today;end.value=addDays(data.today,6)}),btn(d.edit?'Enregistrer les modifications':'Créer l’objectif',()=>{Object.assign(d,{title:title.value.trim(),scope:scope.value,game:g.value,metric:metric.value,target:Number(target.value),starts:start.value,ends:end.value});if(!d.title||!Number.isInteger(d.target)||d.target<1||d.target>100000||!d.starts||!d.ends||d.starts>d.ends){status.textContent='Vérifie le titre, la cible et les dates.';return}void write('loulous_goal_action',{p_id:d.id,p_action:d.edit?'edit':'create',p_mode:mode,p_title:d.title,p_scope:d.scope,p_game:d.game,p_metric:d.metric,p_target:d.target,p_starts:d.starts,p_ends:d.ends},()=>{goalDraft=null})}));if(d.edit)form.append(btn('Annuler la modification',()=>{goalDraft=null;draw()}));body.append(form);
  const grid=el('div','games-grid');for(const goal of data.goals){const card=el('article','games-card');card.append(el('h3','',goal.title),el('p','hint',(goal.scope==='family'?'Famille':'Personnel')+' · '+GAME_NAMES[goal.game]),el('p','',goal.starts+' → '+goal.ends),el('strong','',goal.value+' / '+goal.target+' '+(goal.metric==='xp'?'XP':'récompenses')),bar(goalPercent(goal)),el('p','hint',goalStatus(goal,data.today)));if(goal.mine&&!goal.archived)card.append(btn('Modifier',()=>{goalDraft={...goal,edit:true};draw()}),btn('Archiver',()=>{if(confirm('Archiver cet objectif ?'))void write('loulous_goal_action',{p_id:goal.id,p_action:'archive',p_mode:mode})}));grid.append(card)}body.append(grid);
 }
 function draw(){if(!data||!alive())return;body.replaceChildren();const tabs=el('div','rewards-controls');for(const [v,t] of [['profiles','Profils et records'],['ranking','Classements'],['teams','Équipes'],['goals','Objectifs']]){const b=btn(t,()=>{if(!busy){tab=v;draw()}});b.setAttribute('aria-pressed',String(tab===v));tabs.append(b)}body.append(tabs,btn('Actualiser',()=>{if(!busy)void load()}));({profiles,ranking,teams,goals}[tab])()}
 await load();
}
