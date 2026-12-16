import { CONFIG as C } from './config.js';
const $ = id => document.getElementById(id);
const root = document.documentElement;
const colorQuery = matchMedia('(prefers-color-scheme: dark)');
const themes = ['road','pnw','neon','coast','desert','paper','museum'];
const defaults = {mode:'auto',theme:'road',motion:false};
let preferences = {...defaults};
try {
  const saved = JSON.parse(localStorage.getItem('loulous.appearance.v1') || '{}');
  if (['auto','light','dark'].includes(saved.mode)) preferences.mode = saved.mode;
  if (themes.includes(saved.theme)) preferences.theme = saved.theme;
  if (typeof saved.motion === 'boolean') preferences.motion = saved.motion;
} catch {}
function applyAppearance(save = true) {
  root.dataset.theme = preferences.theme;
  root.dataset.mode = preferences.mode === 'auto' ? (colorQuery.matches?'dark':'light') : preferences.mode;
  root.dataset.reduceMotion = String(preferences.motion);
  for (const radio of document.querySelectorAll('input[name=mode]')) radio.checked = radio.value === preferences.mode;
  $('theme').value = preferences.theme;
  $('reduce-motion').checked = preferences.motion;
  if (save) try {localStorage.setItem('loulous.appearance.v1', JSON.stringify(preferences));} catch {}
}
applyAppearance(false);
colorQuery.addEventListener('change',()=>applyAppearance(false));
$('appearance-toggle').onclick = () => $('appearance').showModal();
$('side-settings').onclick = () => $('appearance').showModal();
for (const el of document.querySelectorAll('[data-close]')) el.onclick=()=>$(el.dataset.close).close();
document.querySelectorAll('input[name=mode]').forEach(el=>el.onchange=()=>{preferences.mode=el.value;applyAppearance();});
$('theme').onchange=()=>{preferences.theme=$('theme').value;applyAppearance();};
$('reduce-motion').onchange=()=>{preferences.motion=$('reduce-motion').checked;applyAppearance();};
$('reset-appearance').onclick=()=>{preferences={...defaults};applyAppearance();};
const destinations = {
  seattle:{title:'Seattle',theme:'pnw',description:'Direction le Nord-Ouest américain : les forêts de conifères, la baie, les cafés et les paysages verdoyants de l’État de Washington.'},
  vegas:{title:'Las Vegas',theme:'neon',description:'Au cœur du Nevada, les enseignes lumineuses contrastent avec les paysages désertiques qui entourent la ville.'},
  la:{title:'Los Angeles',theme:'coast',description:'Une escale californienne entre plages du Pacifique, cinéma, palmiers et collines de Hollywood.'},
  sf:{title:'San Francisco',theme:'coast',description:'Une ville de collines et de rues en pente, au bord de la baie et du Golden Gate.'}
};
let selectedDestination = null;
document.querySelectorAll('[data-destination]').forEach(el => el.onclick = ()=>{
  selectedDestination=destinations[el.dataset.destination];
  $('destination-title').textContent=selectedDestination.title;
  $('destination-text').textContent=selectedDestination.description;
  $('destination-dialog').showModal();
});
$('destination-theme').onclick=()=>{if(selectedDestination){preferences.theme=selectedDestination.theme;applyAppearance();} $('destination-dialog').close();};
function countdown(){
  const now=Date.now(), target=Date.parse(C.departure), end=Date.parse(C.returnDate);
  const remaining=Math.max(0, Math.floor((target-now)/1000));
  const digits=[Math.floor(remaining/86400),Math.floor(remaining%86400/3600),Math.floor(remaining%3600/60),remaining%60];
  ['days','hours','minutes','seconds'].forEach((id,i)=>{$(id).textContent=String(digits[i]).padStart(2,'0');});
  if(now>=target){
    $('clock').hidden=true;
    $('count-title').textContent=now<end?'Le voyage a commencé !':'Les souvenirs restent.';
    $('count-detail').textContent=now<end?'Du 6 au 23 juillet 2027':'Road trip USA · juillet 2027';
  } else {
    $('clock').hidden=false;
    $('count-title').textContent='La route nous attend.';
    $('count-detail').textContent='Départ le 6 juillet 2027';
  }
}
countdown(); setInterval(countdown,1000);

let session=null, expiryTimer=null, signInPending=false;
const message=(str)=>{$('login-message').textContent=str;};
const publicHeaders=()=>({apikey:C.publishableKey});
const authHeaders=(token)=>({...publicHeaders(),Authorization:'Bearer '+token});
const api=(path, options={})=>fetch(C.url+path,{...options,cache:'no-store',signal:options.signal||AbortSignal.timeout(18000)});
const json=async res=>{try{return await res.json();}catch{return null;}};
function loginError(status) {
  if(status===400||status===401||status===403) return 'Connexion refusée. Vérifie ton adresse, ton mot de passe et la confirmation de ton compte.';
  if(status===429) return 'Trop de tentatives. Réessaie dans quelques minutes.';
  return 'Connexion indisponible (HTTP '+status+'). Réessaie plus tard.';
}
$('show-password').onclick=()=>{
  const visible=$('password').type==='password';
  $('password').type=visible?'text':'password';
  $('show-password').textContent=visible?'Masquer':'Afficher';
  $('show-password').setAttribute('aria-pressed',String(visible));
  $('show-password').setAttribute('aria-label',visible?'Masquer le mot de passe':'Afficher le mot de passe');
};
$('login-form').addEventListener('submit',async e=>{
  e.preventDefault(); if(signInPending)return;
  signInPending=true; $('submit-login').disabled=true; message('Connexion en cours…');
  try {
    const res=await api('/auth/v1/token?grant_type=password',{method:'POST',headers:{...publicHeaders(),'Content-Type':'application/json'},body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})});
    const data=await json(res);
    if(!res.ok) throw new Error(loginError(res.status));
    if(typeof data?.access_token!=='string') throw new Error('Réponse de connexion inattendue.');
    const check=await api('/auth/v1/user',{headers:authHeaders(data.access_token)});
    const user=await json(check);
    if(!check.ok||typeof user?.id!=='string') throw new Error('La session n’a pas pu être vérifiée. Reconnecte-toi.');
    const expiresAt = Number(data.expires_at) ? Number(data.expires_at)*1000 : Date.now()+Number(data.expires_in||3600)*1000;
    if(!Number.isFinite(expiresAt)||expiresAt<=Date.now()) throw new Error('La session a expiré. Reconnecte-toi.');
    // Le jeton d'accès est seulement conservé en mémoire. Aucun refresh token n'est stocké.
    session={token:data.access_token,expiresAt};
    clearTimeout(expiryTimer);
    expiryTimer=setTimeout(()=>endSession('Ta session a expiré. Connecte-toi à nouveau.'),Math.min(2147483647,expiresAt-Date.now()));
    $('email').value=''; message('');
    showMember();
  } catch(err) {
    // Ne jamais inclure les réponses brutes ou des jetons dans l'interface.
    session=null; message(err.name==='TypeError'||err.name==='TimeoutError'||err.name==='AbortError'?'Le service est inaccessible. Vérifie ta connexion Internet.':err.message||'La connexion n’a pas abouti.');
  } finally {
    $('password').value='';$('password').type='password';$('show-password').textContent='Afficher';$('show-password').setAttribute('aria-pressed','false');$('show-password').setAttribute('aria-label','Afficher le mot de passe');signInPending=false;$('submit-login').disabled=false;
  }
});
$('logout').onclick=async()=>{
  if(!session)return;
  const token=session.token;
  endSession('Tu es déconnecté de cette page.');
  try {
    const res=await api('/auth/v1/logout?scope=local',{method:'POST',headers:authHeaders(token)});
    if(!res.ok&&!session) message('Session locale fermée ; révocation distante non confirmée.');
  } catch {if(!session)message('Session locale fermée ; révocation distante non confirmée.');}
};
function endSession(notice=''){
  session=null;clearTimeout(expiryTimer);
  $('member-view').hidden=true;$('public-view').hidden=false;$('public-nav').hidden=false;$('login-link').hidden=false;$('logout').hidden=true;$('module-content').replaceChildren();$('module-nav').replaceChildren();$('mobile-nav').replaceChildren();
  $('menu-toggle').setAttribute('aria-controls','public-nav');
  closeMenu();message(notice);location.hash='connexion';
}
document.addEventListener('visibilitychange',()=>{if(session&&Date.now()>=session.expiresAt)endSession('Ta session a expiré. Reconnecte-toi.');});

const modules = {
  visitor: [
    ['home','⌂','Accueil','Les nouvelles du voyage et les derniers souvenirs.'],
    ['journal','✎','Journal de bord','Articles, anecdotes et bilans des journées.'],
    ['photos','▧','Photos','Albums, galerie et meilleurs souvenirs.'],
    ['map','⌖','Carte','Étapes et itinéraire publiés.'],
    ['stats','▥','Statistiques','Le voyage en chiffres.'],
    ['interactions','♡','Interactions','Commentaires, réactions et sondages.']
  ],
  traveler: [
    ['home','⌂','Tableau de bord','Programme du jour et raccourcis personnels.'],
    ['planning','▦','Planning','Journées, visites et calendrier.'],
    ['trips','↔','Trajets','Itinéraires, départs, arrivées et suivi de conduite.'],
    ['flights','✈','Vols','Informations utiles aux voyageurs.'],
    ['stays','▤','Hébergements','Étapes et informations pratiques.'],
    ['visits','⌖','Activités','Lieux à découvrir, visites et coups de cœur.'],
    ['journal','✎','Publications','Préparation des articles et des souvenirs.'],
    ['photos','▧','Photos','Import, albums et gestion des médias.'],
    ['map','⌖','Carte','Lieux pratiques et étapes.'],
    ['stats','▥','Statistiques','Compteurs, records et distances.'],
    ['games','☆','Jeux','Bingo, plaques et défis du voyage.'],
    ['notes','≡','Notes privées','Notes générales, personnelles ou par étape.'],
    ['alerts','♧','Notifications','Rappels et informations du voyage.'],
    ['practical','＋','Infos pratiques','Carnet des destinations et informations d’urgence.']
  ],
  admin: [
    ['home','⌂','Administration','Vue générale des modules et contrôles.'],
    ['members','◎','Membres et droits','Invitations, accès et permissions.'],
    ['modules','▦','Modules','Activation et configuration des fonctions.'],
    ['journal','✎','Publications','Gestion des contenus et de leur visibilité.'],
    ['photos','▧','Médias','Gestion des photographies et des albums.'],
    ['settings','☼','Réglages du site','Nom, identité visuelle et préférences.'],
    ['sync','↻','Synchronisation','État des appareils et transferts.'],
    ['backup','⇩','Sauvegardes','Exports et restauration des données.'],
    ['museum','◇','Mode musée','Finalisation et archivage du voyage.']
  ]
};
const names={visitor:'Espace visiteur',traveler:'Espace voyageurs',admin:'Super-administration'};
let activeSpace='visitor', activeModule='home';
const create=(tag,cls,content)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(content!==undefined)el.textContent=content;return el;};
function navButton(module){
  const [id,icon,label]=module;
  const b=create('button','nav-button');b.type='button';b.dataset.module=id;
  const i=create('span','nav-icon',icon);i.setAttribute('aria-hidden','true');b.append(i,create('span','',label));
  if(activeModule===id)b.setAttribute('aria-current','page');
  b.onclick=()=>openModule(id,true);return b;
}
function closeMenu(){
  $('public-nav').classList.remove('open');$('sidebar').classList.remove('open');
  $('menu-toggle').setAttribute('aria-expanded','false');
  $('menu-toggle').setAttribute('aria-label','Ouvrir le menu');
}
$('menu-toggle').onclick=()=>{
  const el=session?$('sidebar'):$('public-nav');
  const on=!el.classList.contains('open');closeMenu();if(on){el.classList.add('open');$('menu-toggle').setAttribute('aria-expanded','true');$('menu-toggle').setAttribute('aria-label','Fermer le menu');}
};
$('public-nav').addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
function showMember(){
  $('public-view').hidden=true;$('member-view').hidden=false;$('public-nav').hidden=true;$('login-link').hidden=true;$('logout').hidden=false;
  $('menu-toggle').setAttribute('aria-controls','sidebar');
  closeMenu();
  activeSpace='visitor';activeModule='home'; renderWorkspace();
  // Le hash public ne sert pas à accorder des droits ou à charger des données.
  history.replaceState(null,'',location.pathname+location.search);
  window.scrollTo({top:0,behavior:'instant'});
}
document.querySelectorAll('[data-space]').forEach(b=>b.onclick=()=>{
  if(!session)return;activeSpace=b.dataset.space;activeModule='home';closeMenu();renderWorkspace();$('module-content').focus({preventScroll:true});
});
function openModule(id,focus=false){
  if(!session||!modules[activeSpace].some(m=>m[0]===id))return;
  activeModule=id;renderWorkspace();closeMenu();
  if(focus){$('module-content').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});}
}
function renderWorkspace(){
  if(!session)return;
  const list=modules[activeSpace];$('space-title').textContent=names[activeSpace];
  document.querySelectorAll('[data-space]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.space===activeSpace)));
  $('module-nav').replaceChildren(...list.map(navButton));
  let mobile=activeSpace==='visitor'?['home','journal','photos','map']:activeSpace==='traveler'?['home','planning','photos','map']:['home','members','modules','settings'];
  $('mobile-nav').replaceChildren(...mobile.map(k=>navButton(list.find(m=>m[0]===k))));
  const box=$('module-content');box.replaceChildren();
  if(activeModule==='home'){
    const hero=create('div','module-hero');
    const title=activeSpace==='visitor'?'Le voyage commence ici.':activeSpace==='traveler'?'Prêts pour la prochaine étape ?':'Les coulisses du voyage.';
    const desc=activeSpace==='visitor'?'Retrouve ici les souvenirs qui seront partagés pendant le voyage.':activeSpace==='traveler'?'Organisation, photos, itinéraires : un espace pour préparer et vivre le road trip.':'Les futurs outils de configuration, de gestion et de contrôle.';
    hero.append(create('h2','',title),create('p','',desc));box.append(hero);
    const heading=create('div','module-heading');heading.append(create('h2','','Les modules'),create('p','','Sélectionne un module pour découvrir sa future place dans l’application.'));box.append(heading);
    const grid=create('div','dashboard-grid');
    for(const entry of list.slice(1)){
      const b=create('button','dashboard-card');b.type='button';
      const icon=create('span','card-icon',entry[1]);icon.setAttribute('aria-hidden','true');
      b.append(icon,create('h3','',entry[2]),create('p','',entry[3]));b.onclick=()=>openModule(entry[0],true);grid.append(b);
    }box.append(grid);
  }else{
    const entry=list.find(m=>m[0]===activeModule);
    const head=create('div','module-heading');head.append(create('h2','',entry[2]),create('p','',entry[3]));box.append(head);
    const empty=create('div','empty-panel');
    const icon=create('div','empty-icon',entry[1]);icon.setAttribute('aria-hidden','true');
    empty.append(icon,create('h3','','À venir'),create('p','','Cette vue présente uniquement la structure du futur module. Les données, formulaires, autorisations et actions seront développés dans les prochaines versions.'));
    if(activeModule==='settings'){const b=create('button','btn','Essayer les thèmes graphiques');b.onclick=()=>$('appearance').showModal();empty.append(b);}
    else if(activeModule==='museum'){const b=create('button','btn outline','Prévisualiser la palette sépia');b.onclick=()=>{preferences.theme='museum';applyAppearance();};empty.append(b);}
    else{const b=create('button','btn outline','Revenir à l’accueil');b.onclick=()=>openModule('home',true);empty.append(b);}
    box.append(empty);
  }
}
document.querySelector('.brand').addEventListener('click',e=>{if(session){e.preventDefault();openModule('home',true);}});
