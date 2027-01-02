import {Auth} from '../../services/auth.js?v=0.9.11';
import {create as el} from '../../utils/dom.js?v=0.9.11';
import {CONFIG} from '../../config.js?v=0.9.11';
import {CATEGORIES,DIFFICULTIES,MODES,SCOPES,availability,normalizeCatalog,normalizeState,safeSource,pct} from './quiz-model.js?v=0.9.11';
let dispose=()=>{};
export function disposeQuiz(){dispose();dispose=()=>{}}
const btn=(t,f)=>{const b=el('button','btn outline',t);b.type='button';b.onclick=f;return b};
const select=(label,choices,value='')=>{const s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of choices){const o=el('option','',t);o.value=String(v);s.append(o)}s.value=String(value);return s};
const field=(t,x)=>{const l=el('label','bingo-field',t);l.append(x);return l};
const fmt=v=>new Date(v).toLocaleString('fr-FR');
export async function renderQuiz(root,{current,back,mode:initialMode}){
 disposeQuiz();let closed=false,busy=false,pending=null,state=null,data=null,timer=null,seq=0;
 let config={mode:initialMode||(Date.now()<Date.parse(CONFIG.departure)?'test':'real'),scope:'individual',category:'',difficulty:0,destination:'',count:10,seconds:0};
 const panel=el('section','challenge-panel quiz-panel'),header=el('div','plates-header'),status=el('p','hint'),body=el('div');
 const alive=()=>!closed&&current()&&panel.isConnected;
 function stopTimer(){if(timer!==null)clearInterval(timer);timer=null}
 dispose=()=>{closed=true;seq++;stopTimer()};
 header.append(btn('← Jeux et défis',()=>{if(!busy&&(!pending||confirm('Quitter la tentative non confirmée ? La partie enregistrée restera disponible.'))){disposeQuiz();back()}}),el('h2','','Quiz américains'));
 status.setAttribute('role','status');panel.append(header,status,body);root.replaceChildren(panel);
 const err=e=>{const m=String(e?.message)+' '+String(e?.code);return /ACCESS_DENIED|42501/.test(m)?'Accès aux quiz suspendu.':/QUIZ_ACTIVE/.test(m)?'Une partie est déjà en cours. Actualise pour la reprendre.':/QUIZ_TOO_FEW/.test(m)?'Pas assez de questions pour ces filtres.':/QUIZ_RATE/.test(m)?'Trop de parties démarrées. Réessaie dans une minute.':'Opération non confirmée. Réessaie ou actualise ta partie.'};
 async function load(){
  const n=++seq;stopTimer();pending=null;busy=true;status.textContent='Chargement…';body.replaceChildren();
  try{const r=normalizeCatalog(await Auth.rpc('loulous_quiz_read'));if(!alive()||n!==seq)return;data=r;state=r.active||null;busy=false;status.textContent='';draw()}
  catch(e){if(alive()&&n===seq){busy=false;status.textContent=err(e);body.replaceChildren(btn('Réessayer',load))}}
 }
 async function request(fn,args){
  if(busy||!alive())return;
  pending={fn,args};busy=true;stopTimer();status.textContent='Enregistrement serveur…';
  // Ne pas reconstruire une question chronométrée avec un ancien délai.
  body.replaceChildren(el('p','hint','En attente de confirmation…'));
  try{const r=normalizeState(await Auth.rpc(fn,args));if(!alive())return;state=r;pending=null;busy=false;status.textContent='';if(r.abandoned){await load();return}draw()}
  catch(e){if(alive()){busy=false;status.textContent=err(e);drawRecovery()}}
 }
 function drawRecovery(){body.replaceChildren(btn('Réessayer la même opération',()=>{const p=pending;if(p)void request(p.fn,p.args)}),btn('Actualiser depuis le serveur',()=>{if(!busy)void load()}))}
 function action(kind,choice=null){if(!state||busy)return;void request('loulous_quiz_action',{p_id:state.id,p_position:state.position,p_action:kind,p_choice:choice})}
 function source(url){if(!safeSource(url))return el('span','hint','Source indisponible');const a=el('a','btn outline','Consulter la source');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
 function feedback(c,options){
  const card=el('div','quiz-feedback '+(c.success?'quiz-good':'quiz-bad'));
  card.append(el('h3','',c.success?'Bonne réponse !':c.expired?'Temps écoulé':c.choice===-1?'Question passée':'Réponse incorrecte'),el('p','','Bonne réponse : '+options[c.correct]),el('p','',c.explanation),source(c.source));
  return card;
 }
 function draw(){
  if(!alive())return;stopTimer();body.replaceChildren();
  if(!state){drawSetup();return}
  const top=el('div','quiz-summary');top.append(el('span','hint',MODES[state.mode]+' · '+SCOPES[state.scope]),el('strong','quiz-score',state.score+' / '+state.total+' bonnes réponses'),el('p','hint','+'+state.personal+' XP personnels · +'+state.family+' XP familiaux'));
  const progress=el('progress');progress.max=state.total;progress.value=state.answered;progress.setAttribute('aria-label','Questions corrigées');top.append(progress);body.append(top);
  if(state.finished){
   const result=el('article','games-card quiz-result');result.append(el('h3','','Quiz terminé'),el('strong','games-level',pct(state.score,state.total)+' %'),el('p','hint','Les XP déjà obtenus pour une question ne sont pas crédités une seconde fois.'));
   if(state.correction)result.append(feedback(state.correction,state.question.options));
   result.append(btn('Nouvelle partie',load));body.append(result);
   const review=el('details','games-card');review.append(el('summary','','Revoir les réponses ('+state.review.length+')'));for(const q of state.review){const x=el('div','quiz-review');x.append(el('h4','',q.prompt),el('p','hint','Ta réponse : '+(q.choice===-1?'Passée':q.options[q.choice])),feedback(q,q.options));review.append(x)}body.append(review);return
  }
  const q=state.question,card=el('article','games-card quiz-question');
  card.append(el('span','hint','Question '+state.position+' / '+state.total+' · '+CATEGORIES[q.category]+' · '+DIFFICULTIES[q.difficulty]),el('h3','',q.prompt));
  const options=el('div','quiz-options');const buttons=[];
  for(let i=0;i<q.options.length;i++){const b=btn(String.fromCharCode(65+i)+' · '+q.options[i],()=>action('answer',i));b.className='btn outline quiz-answer';b.disabled=!!state.correction;if(state.correction){if(i===state.correction.correct)b.className+=' quiz-answer-correct';else if(i===state.correction.choice)b.className+=' quiz-answer-wrong'}buttons.push(b);options.append(b)}
  if(!state.correction&&state.seconds>0){
   const clock=el('p','quiz-clock');clock.setAttribute('aria-label','Temps restant');card.append(clock);
   const remain=Math.max(0,Number(state.remaining)||0),deadline=performance.now()+remain*1000;
   const update=()=>{if(!alive()){stopTimer();return}const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));clock.textContent=left?'⏱ '+left+' s':'Temps écoulé · affiche la correction';if(!left){buttons.forEach(b=>b.disabled=true);stopTimer()}};
   update();if(remain>0)timer=setInterval(update,250)
  }
  card.append(options);
  if(state.correction){
   const f=feedback(state.correction,q.options);f.append(el('p','hint','+'+state.correction.personal+' XP personnels · +'+state.correction.family+' XP familiaux'));card.append(f,btn('Question suivante',()=>action('next')))
  }else card.append(btn('Passer / afficher la correction',()=>action('answer',-1)));
  body.append(card,btn('Abandonner la partie',()=>{if(confirm('Abandonner cette partie ? Les réponses et XP déjà confirmés sont conservés.'))action('abandon')}));
 }
 function drawSetup(){
  const card=el('article','games-card quiz-config');card.append(el('h3','','Préparer un quiz'),el('p','hint','Jouez à l’arrêt ou comme passagers. Les jeux familiaux se jouent ensemble sur cet appareil.'));
  const category=select('Catégorie',[['','Toutes les catégories'],...Object.entries(CATEGORIES)],config.category);
  const difficulty=select('Difficulté',DIFFICULTIES.map((x,i)=>[i,x]),config.difficulty);
  const destination=select('Destination',[['','Toutes les destinations'],...[...new Set(data.catalog.map(x=>x.destination).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr')).map(v=>[v,v])],config.destination);
  const mode=select('Mode',Object.entries(MODES),config.mode),scope=select('Participation',Object.entries(SCOPES),config.scope);
  const seconds=select('Chronomètre',[[0,'Sans chronomètre'],[30,'30 secondes par question'],[60,'60 secondes par question']],config.seconds);
  const count=el('input');count.type='number';count.min='1';count.max='30';count.step='1';count.setAttribute('aria-label','Nombre de questions');count.value=String(config.count);
  const available=el('p','hint');available.setAttribute('role','status');
  const start=btn('Démarrer le quiz',()=>{
   if(start.disabled||busy)return;
   if(config.mode==='real'&&!confirm('Cette partie compte pour la progression du voyage réel. Continuer ?'))return;
   void request('loulous_quiz_start',{p_id:crypto.randomUUID(),p_mode:config.mode,p_scope:config.scope,p_category:config.category,p_difficulty:config.difficulty,p_destination:config.destination,p_count:config.count,p_seconds:config.seconds})
  });
  const read=()=>{config={mode:mode.value,scope:scope.value,category:category.value,difficulty:Number(difficulty.value),destination:destination.value,count:Number(count.value),seconds:Number(seconds.value)}};
  function update(clamp=false){read();const n=availability(data.catalog,config.category,config.difficulty,config.destination);const max=Math.min(30,n);count.max=String(max||1);
   if(clamp&&max>0&&config.count>max){count.value=String(max);config.count=max}
   available.textContent=n?n+' question(s) disponible(s) · 1 à '+max+' par partie':'Aucune question avec ces filtres. Modifie la sélection.';start.disabled=!Number.isInteger(config.count)||config.count<1||config.count>max;
  }
  for(const x of [category,difficulty,destination])x.onchange=()=>update(true);for(const x of [mode,scope,seconds])x.onchange=()=>update();count.oninput=()=>update();
  const filters=el('div','challenge-filters');filters.append(field('Catégorie',category),field('Difficulté',difficulty),field('Destination',destination),field('Nombre de questions',count),field('Chronomètre',seconds),field('Mode',mode),field('Participation',scope));
  card.append(filters,available,start);body.append(card);update(true);
  if(data.history.length){const h=el('details','games-card');h.append(el('summary','','Mes 20 dernières parties terminées'));for(const s of data.history){const row=el('div','games-member');row.append(el('span','',fmt(s.completed_at)+' · '+(MODES[s.mode]||s.mode)+' · '+s.score+'/'+s.total),btn('Revoir',()=>{if(!busy)void request('loulous_quiz_action',{p_id:s.id,p_position:1,p_action:'read',p_choice:null})}));h.append(row)}body.append(h)}
 }
 await load()
}
