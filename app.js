import { CONFIG as C } from './config.js';
import { Auth } from './auth.js';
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

let session=null, profile=null, signInPending=false, checkPending=false, generation=0;
const message=str=>{$('login-message').textContent=str;};
const ROLE_LABEL={visitor:'Visiteur',administrator:'Administrateur / voyageur',super_admin:'Super-administrateur'};
const allowedSpace=space=>!!profile?.active&&(space==='visitor'||(space==='traveler'&&['administrator','super_admin'].includes(profile.role))||(space==='admin'&&profile.role==='super_admin'));
const canInvite=()=>!!profile?.active&&(profile.role==='super_admin'||(profile.role==='administrator'&&profile.can_invite));
const invitationPattern=/^[a-f0-9]{64}$/;
let incoming='';
const fromHash=location.hash.match(/^#invite=([a-f0-9]{64})$/);
if(fromHash){incoming=fromHash[1];history.replaceState(null,'',location.pathname+location.search+'#connexion');}
if(incoming)message('Invitation détectée. Connecte-toi avec le compte fourni par ton administrateur.');
if(!Auth.supportsRemember)$('remember-session').disabled=true;
function readable(e){
  if(e?.code?.includes('INVITATION'))return 'Invitation invalide, expirée, épuisée ou révoquée.';
  if(e?.status===403||e?.code==='ACCESS_DENIED')return 'Accès refusé par le serveur.';
  if(e?.status===401||e?.status===400)return 'Connexion ou opération refusée. Vérifie les informations.';
  if(e?.status===429)return 'Trop de tentatives. Réessaie plus tard.';
  if(e?.status===404)return 'Module SQL introuvable. Vérifie que la migration v0.3.0 est installée.';
  return 'Service indisponible ou opération non validée. Réessaie.';
}
$('show-password').onclick=()=>{
 const visible=$('password').type==='password';
 $('password').type=visible?'text':'password';
 $('show-password').textContent=visible?'Masquer':'Afficher';$('show-password').setAttribute('aria-pressed',String(visible));$('show-password').setAttribute('aria-label',visible?'Masquer le mot de passe':'Afficher le mot de passe');
};
function publicScreen(notice=''){
 $('member-view').hidden=true;$('public-view').hidden=false;$('public-nav').hidden=false;$('login-link').hidden=false;$('logout').hidden=true;
 $('module-content').replaceChildren();$('module-nav').replaceChildren();$('mobile-nav').replaceChildren();$('menu-toggle').setAttribute('aria-controls','public-nav');
 $('login-form').hidden=false;$('pending-membership').hidden=true;closeMenu();message(notice);
}
function pendingScreen(){
 publicScreen();$('login-form').hidden=true;$('pending-membership').hidden=false;$('logout').hidden=false;
 $('pending-title').textContent=profile&&!profile.active?'Compte suspendu':'Compte authentifié, accès non accordé';
 $('pending-text').textContent=profile&&!profile.active?'Contacte un super-administrateur. Une invitation ne peut pas réactiver ton compte.':'Saisis ton code d’invitation ou demande l’accès à un administrateur.';
 $('redeem-form').hidden=!!profile;$('invite-code').value=incoming;$('redeem-message').textContent='';
 location.hash='connexion';
}
async function loadProfile(){
 const stamp=generation, uid=session?.id;if(!uid)return;
 const rows=await Auth.select('loulous_profiles','?select=id,first_name,last_name,avatar,role,active,can_invite&id=eq.'+encodeURIComponent(uid));
 if(stamp!==generation||session?.id!==uid)return;
 profile=Array.isArray(rows)&&rows.length===1&&rows[0].id===uid?rows[0]:null;
 if(profile&&(!Object.hasOwn(ROLE_LABEL,profile.role)||typeof profile.active!=='boolean'))throw new Error('INVALID_PROFILE');
 if(!profile?.active){pendingScreen();return}
 incoming='';showMember();
}
async function login(email,password,persist){
 const stamp=++generation;
 session=await Auth.signIn(email,password,persist);
 if(stamp!==generation)return;
 await loadProfile();
}
$('login-form').onsubmit=async e=>{
 e.preventDefault();if(signInPending)return;
 signInPending=true;$('submit-login').disabled=true;message('Connexion en cours…');
 try{await login($('email').value.trim(),$('password').value,$('remember-session').checked);$('email').value='';}
 catch(err){Auth.clear();session=null;profile=null;publicScreen(readable(err));}
 finally{$('password').value='';$('password').type='password';$('show-password').textContent='Afficher';$('show-password').setAttribute('aria-pressed','false');$('show-password').setAttribute('aria-label','Afficher le mot de passe');signInPending=false;$('submit-login').disabled=false;}
};
async function logout(scope='local'){
 generation++;session=null;profile=null;incoming='';publicScreen('Tu es déconnecté.');location.hash='connexion';
 try{await Auth.signOut(scope)}catch{message('Session locale fermée ; révocation distante non confirmée.');}
}
$('logout').onclick=()=>logout();$('pending-logout').onclick=()=>logout();
$('redeem-form').onsubmit=async e=>{
 e.preventDefault();const code=$('invite-code').value.trim().toLowerCase();
 if(!session||profile||!invitationPattern.test(code)){$('redeem-message').textContent='Code invalide.';return}
 $('redeem-button').disabled=true;
 try{await Auth.rpc('loulous_redeem_invite',{p_code:code});incoming='';$('invite-code').value='';await loadProfile();}
 catch(err){$('redeem-message').textContent=readable(err)}
 finally{$('redeem-button').disabled=false}
};
async function refreshAccess(){
 if(!session||signInPending||checkPending)return;
 const stamp=generation;checkPending=true;
 try{
  const actor=await Auth.user();
  if(stamp!==generation)return;
  if(actor?.id!==session.id)throw new Error('INVALID_SESSION');
  const rows=await Auth.select('loulous_profiles','?select=id,first_name,last_name,avatar,role,active,can_invite&id=eq.'+encodeURIComponent(session.id));
  if(stamp!==generation)return;
  const next=Array.isArray(rows)&&rows.length===1?rows[0]:null;
  const changed=JSON.stringify(next)!==JSON.stringify(profile);
  if(changed){
   profile=next;
   if(!profile?.active||!Object.hasOwn(ROLE_LABEL,profile.role))pendingScreen();
   else{if(!allowedSpace(activeSpace))activeSpace='visitor';showMember(true)}
  }
 }catch(err){
  if(stamp===generation){generation++;Auth.clear();session=null;profile=null;publicScreen('Session à vérifier. Reconnecte-toi.');}
 }finally{checkPending=false}
}
setInterval(()=>{if(!document.hidden)refreshAccess()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAccess()});
window.addEventListener('storage',e=>{if(e.key==='loulous.session.v3'&&Auth.remembered&&e.newValue===null&&session){generation++;Auth.clear();session=null;profile=null;publicScreen('Session terminée sur cet appareil.')}});
const modules = {
  visitor: [
    ['home','⌂','Accueil','Les nouvelles du voyage et les derniers souvenirs.'],
    ['journal','✎','Journal de bord','Articles, anecdotes et bilans des journées.'],
    ['photos','▧','Photos','Albums, galerie et meilleurs souvenirs.'],
    ['map','⌖','Carte','Étapes et itinéraire publiés.'],
    ['stats','▥','Statistiques','Le voyage en chiffres.'],
    ['interactions','♡','Interactions','Commentaires, réactions et sondages.'],
    ['profile','◎','Mon profil','Prénom, nom et avatar.']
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
    ['practical','＋','Infos pratiques','Carnet des destinations et informations d’urgence.'],
    ['invites','＋','Invitations','Créer et révoquer des liens.'],
    ['profile','◎','Mon profil','Prénom, nom et avatar.']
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
    ['museum','◇','Mode musée','Finalisation et archivage du voyage.'],
    ['invites','＋','Invitations','Créer et révoquer des liens.'],
    ['profile','◎','Mon profil','Prénom, nom et avatar.'],
    ['security','✓','Contrôles des accès','Tests réels des politiques RLS.']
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
  const el=profile?.active?$('sidebar'):$('public-nav');
  const on=!el.classList.contains('open');closeMenu();if(on){el.classList.add('open');$('menu-toggle').setAttribute('aria-expanded','true');$('menu-toggle').setAttribute('aria-label','Fermer le menu');}
};
$('public-nav').addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
function showMember(preserve=false){
  if(!profile?.active)return;
  $('public-view').hidden=true;$('member-view').hidden=false;$('public-nav').hidden=true;$('login-link').hidden=true;$('logout').hidden=false;
  $('menu-toggle').setAttribute('aria-controls','sidebar');
  closeMenu();
  if(!preserve){activeSpace='visitor';activeModule='home';}
  if(!allowedSpace(activeSpace)){activeSpace='visitor';activeModule='home';}
  $('login-form').hidden=false;$('pending-membership').hidden=true;
  $('role-notice').textContent=ROLE_LABEL[profile.role];$('member-greeting').textContent='Bienvenue'+(profile.first_name?' '+profile.first_name:'')+' !';
  $('side-diagnostic').hidden=profile.role!=='super_admin';renderWorkspace();
  // Le hash public ne sert pas à accorder des droits ou à charger des données.
  history.replaceState(null,'',location.pathname+location.search);
  window.scrollTo({top:0,behavior:'instant'});
}
document.querySelectorAll('[data-space]').forEach(b=>b.onclick=()=>{
  if(!allowedSpace(b.dataset.space))return;activeSpace=b.dataset.space;activeModule='home';closeMenu();renderWorkspace();$('module-content').focus({preventScroll:true});
});
function openModule(id,focus=false){
  if(!allowedSpace(activeSpace)||!moduleList().some(m=>m[0]===id))return;
  activeModule=id;renderWorkspace();closeMenu();
  if(focus){$('module-content').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});}
}
function moduleList(){return modules[activeSpace].filter(m=>m[0]!=='invites'||canInvite());}
function renderWorkspace(){
  if(!allowedSpace(activeSpace))return;
  const list=moduleList();if(!list.some(m=>m[0]===activeModule))activeModule='home';$('space-title').textContent=names[activeSpace];
  document.querySelectorAll('[data-space]').forEach(btn=>{btn.hidden=!allowedSpace(btn.dataset.space);btn.setAttribute('aria-pressed',String(btn.dataset.space===activeSpace))});
  $('module-nav').replaceChildren(...list.map(navButton));
  let mobile=activeSpace==='visitor'?['home','journal','photos','map']:activeSpace==='traveler'?['home','planning','photos','map']:['home','members','modules','settings'];
  $('mobile-nav').replaceChildren(...mobile.map(k=>navButton(list.find(m=>m[0]===k))));
  const box=$('module-content');box.replaceChildren();
  if(activeModule==='profile'){renderProfile(box);return}
  if(activeModule==='members'){renderMembers(box);return}
  if(activeModule==='invites'){renderInvites(box);return}
  if(activeModule==='security'){renderSecurity(box);return}
  if(activeModule==='home'){
    const hero=create('div','module-hero');
    const title=activeSpace==='visitor'?'Le voyage commence ici.':activeSpace==='traveler'?'Prêts pour la prochaine étape ?':'Les coulisses du voyage.';
    const desc=activeSpace==='visitor'?'Retrouve ici les souvenirs qui seront partagés pendant le voyage.':activeSpace==='traveler'?'Organisation, photos, itinéraires : un espace pour préparer et vivre le road trip.':'Les futurs outils de configuration, de gestion et de contrôle.';
    hero.append(create('h2','',title),create('p','',desc));box.append(hero);
    const heading=create('div','module-heading');heading.append(create('h2','','Les modules'),create('p','','Sélectionne un module. Les contenus seront ajoutés progressivement.'));box.append(heading);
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
    empty.append(icon,create('h3','','À venir'),create('p','','Ce module n’est pas encore développé. Aucun contenu de voyage réel n’est disponible ici.'));
    if(activeModule==='settings'){const b=create('button','btn','Essayer les thèmes graphiques');b.onclick=()=>$('appearance').showModal();empty.append(b);}
    else if(activeModule==='museum'){const b=create('button','btn outline','Prévisualiser la palette sépia');b.onclick=()=>{preferences.theme='museum';applyAppearance();};empty.append(b);}
    else{const b=create('button','btn outline','Revenir à l’accueil');b.onclick=()=>openModule('home',true);empty.append(b);}
    box.append(empty);
  }
}
document.querySelector('.brand').addEventListener('click',e=>{if(profile?.active){e.preventDefault();openModule('home',true);}});

const field=(labelText,tag,options={})=>{
 const label=create('label','account-field',labelText),control=create(tag,'account-control');
 for(const [k,v] of Object.entries(options))control[k]=v;
 label.append(control);return [label,control];
};
function selectField(labelText,choices,value){
 const [label,control]=field(labelText,'select');
 for(const [key,text] of choices){const o=create('option','',text);o.value=key;control.append(o)}
 control.value=value;return [label,control]
}
function button(label,fn,cls='btn'){const b=create('button',cls,label);b.type='button';b.onclick=fn;return b}
function section(box,title,desc){const h=create('div','module-heading');h.append(create('h2','',title),create('p','',desc));box.append(h);const card=create('div','account-panel');box.append(card);return card}
function statusNode(){const p=create('p','form-message');p.setAttribute('role','status');return p}
function renderProfile(box){
 const card=section(box,'Mon profil','Personnalise ton identité dans le carnet de voyage.');
 const f=create('form','account-form'),[firstL,first]=field('Prénom','input',{value:profile.first_name,required:true,maxLength:60}),[lastL,last]=field('Nom','input',{value:profile.last_name,maxLength:60});
 const [avatarL,avatar]=selectField('Avatar',[['initials','Initiales'],['sun','☀ Soleil'],['mountain','▲ Montagne'],['road','↔ Route'],['cactus','🌵 Cactus'],['star','★ Étoile']],profile.avatar);
 const status=statusNode(),save=create('button','btn','Enregistrer le profil');save.type='submit';
 const visual=create('div','avatar-preview',profile.avatar==='initials'?(profile.first_name[0]||'?').toUpperCase():({sun:'☀',mountain:'▲',road:'↔',cactus:'🌵',star:'★'}[profile.avatar]||'?'));
 card.append(visual,create('p','',ROLE_LABEL[profile.role]));
 f.append(firstL,lastL,avatarL,save,status);card.append(f);
 f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{const p=await Auth.rpc('loulous_update_profile',{p_first:first.value,p_last:last.value,p_avatar:avatar.value});if(!session||p.id!==session.id)return;profile=p;renderWorkspace();$('access-notice').textContent='Profil enregistré.'}catch(err){status.textContent=readable(err)}finally{save.disabled=false}};
 const actions=create('div','account-actions');actions.append(button('Déconnecter tous mes appareils',()=>{if(confirm('Fermer toutes tes sessions de connexion ?'))logout('global')},'btn outline'));
 card.append(actions,create('p','hint','La révocation invalide le renouvellement des sessions ; les jetons déjà émis expirent selon la configuration Supabase. Les véritables photos de profil seront ajoutées au module médias.'));
}
async function renderMembers(box){
 if(profile?.role!=='super_admin')return;
 const card=section(box,'Membres et droits','Les rôles et suspensions sont contrôlés par Supabase.');
 const status=statusNode();status.textContent='Chargement…';card.append(status);
 try{
  const list=await Auth.select('loulous_profiles','?select=id,first_name,last_name,role,active,can_invite&order=created_at.asc');
  if(!card.isConnected)return;status.textContent=list.length+' membre(s)';
  for(const p of list){
   const item=create('div','member-row');
   item.append(create('h3','',(p.first_name+' '+p.last_name).trim()||'Profil à compléter'),create('p','hint',p.id===session.id?'Ton compte · '+ROLE_LABEL[p.role]:p.id));
   if(p.id===session.id){card.append(item);continue}
   const [roleL,role]=selectField('Rôle',Object.entries(ROLE_LABEL),p.role);
   const [activeL,active]=field('Compte actif','input',{type:'checkbox',checked:p.active});
   const [inviteL,invite]=field('Droit d’inviter (administrateur)','input',{type:'checkbox',checked:p.can_invite});
   const update=button('Appliquer',async()=>{if(!confirm('Confirmer la modification de ce membre ?'))return;update.disabled=true;try{await Auth.rpc('loulous_set_member',{p_id:p.id,p_role:role.value,p_active:active.checked,p_can_invite:invite.checked});if(card.isConnected)renderWorkspace()}catch(e){status.textContent=readable(e)}finally{update.disabled=false}});
   item.append(roleL,activeL,inviteL,update);card.append(item)
  }
 }catch(e){status.textContent=readable(e)}
}
async function renderInvites(box){
 if(!canInvite())return;
 const card=section(box,'Invitations','Un lien réutilisable donne uniquement le rôle visiteur à un compte Auth déjà créé.');
 const f=create('form','account-form'),[labelL,label]=field('Nom du groupe','input',{required:true,maxLength:80,placeholder:'Famille et amis'});
 const [daysL,days]=field('Validité (jours)','input',{type:'number',min:1,max:30,value:7,required:true});
 const [usesL,uses]=field('Nombre d’utilisations','input',{type:'number',min:1,max:30,value:20,required:true});
 const submit=create('button','btn','Créer le lien');submit.type='submit';
 const status=statusNode(),result=create('div','invite-result'),listPanel=create('div','invite-list');f.append(labelL,daysL,usesL,submit,status,result);card.append(f,listPanel);
 async function list(){
  const records=await Auth.rpc('loulous_list_invites');
  if(!card.isConnected)return;listPanel.replaceChildren(create('h3','','Liens créés'));
  if(!records.length)listPanel.append(create('p','','Aucune invitation.'));
  for(const r of records){
   const row=create('div','member-row'),expired=!!r.revoked_at||Date.parse(r.expires_at)<=Date.now()||r.used_count>=r.max_uses;
   row.append(create('strong','',r.label),create('p','',r.used_count+'/'+r.max_uses+' utilisations · '+(r.revoked_at?'Révoquée':expired?'Expirée ou épuisée':'Valide jusqu’au '+new Date(r.expires_at).toLocaleString('fr-FR'))));
   if(!r.revoked_at)row.append(button('Révoquer',async()=>{if(!confirm('Révoquer définitivement ce lien ?'))return;try{await Auth.rpc('loulous_revoke_invite',{p_id:r.id});await list()}catch(e){status.textContent=readable(e)}},'btn outline'));listPanel.append(row)
  }
 }
 f.onsubmit=async e=>{
  e.preventDefault();submit.disabled=true;result.replaceChildren();
  try{
   const r=await Auth.rpc('loulous_create_invite',{p_label:label.value,p_days:Number(days.value),p_max_uses:Number(uses.value)});
   if(!card.isConnected)return;
   const code=r.code;if(!invitationPattern.test(code))throw new Error('INVALID_INVITATION');
   // Si développement local, le lien doit pointer vers le site public, jamais localhost.
   const url=new URL('https://sgrapy.github.io/les-loulous-usa-2027/');url.hash='invite='+code;
   const input=create('input','account-control');input.value=url.href;input.readOnly=true;input.setAttribute('aria-label','Lien d’invitation');
   result.append(create('strong','','Copie ce lien maintenant : il ne sera plus affichable ensuite.'),input,button('Copier le lien',async()=>{try{await navigator.clipboard.writeText(input.value);status.textContent='Lien copié.'}catch{input.select();status.textContent='Copie manuellement le lien sélectionné.'}}));
   status.textContent='Invitation créée.';await list();
  }catch(err){status.textContent=readable(err)}finally{submit.disabled=false}
 };
 try{await list()}catch(e){status.textContent=readable(e)}
}
function renderSecurity(box){
 if(profile?.role!=='super_admin')return;
 const card=section(box,'Contrôles des accès','Tests en lecture sur des données fictives. Aucun contenu réel n’est modifié.');
 const status=statusNode();
 card.append(button('Tester SQL et RLS',async()=>{
  status.textContent='Test en cours…';
  try{
   const rows=await Auth.select('loulous_access_probe','?select=scope');
   let anonDenied=false;try{await Auth.anonymousProbe()}catch(e){anonDenied=[401,403].includes(e.status)}
   const shown=rows.map(r=>r.scope).sort().join(',');status.textContent=shown==='member,super_admin,traveler'&&anonDenied?'OK — trois accès autorisés ; lecture anonyme refusée.':'ÉCHEC — résultats inattendus.';
  }catch(e){status.textContent=readable(e)}
 }),status);
}
async function restore(){
 $('submit-login').disabled=true;
 try{session=await Auth.restore();if(session)await loadProfile()}
 catch(err){Auth.clear();session=null;profile=null;publicScreen('Session précédente non disponible. Reconnecte-toi.')}
 finally{$('submit-login').disabled=false}
}
restore();
