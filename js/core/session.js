import {readGamesVault,clearGamesVault,setGamesBlocked} from '../modules/games/offline-vault.js?v=0.9.12';
import {pending as photoKeys,remove as removePhoto} from "../modules/journal/outbox.js?v=0.9.12";
import {clearStatsVault,readStatsVault} from '../modules/stats-transfer/vault.js?v=0.9.12';
import {disposePublicMap} from '../components/public-map.js?v=0.9.12';
import {clearVaults,hasVault} from '../modules/gps/vault.js?v=0.9.12';
import {clearOfflineSnapshot,readOfflineSnapshot} from '../services/offline.js?v=0.9.12';
import { Auth } from '../services/auth.js?v=0.9.12';
import { $ } from '../utils/dom.js?v=0.9.12';
import { readable } from '../utils/errors.js?v=0.9.12';
import { ROLE_LABEL } from './permissions.js?v=0.9.12';
import { acceptSettings, fetchMemberSettings, resetMemberSettings, settings } from '../services/settings.js?v=0.9.12';
import { invitationPattern } from './validation.js?v=0.9.12';

export let session = null, profile = null;
let signInPending = false, checkPending = false, generation = 0;
let workspace;
export function setProfile(value) { profile = value; }
const message=str=>{$('login-message').textContent=str;};
let incoming='';
function publicScreen(notice=''){
 workspace.disposeGames?.();workspace.disposeMap?.();workspace.disposeTrips?.();workspace.disposeGPS?.();workspace.disposeStats?.();workspace.disposeStatsRights?.();workspace.disposePublications?.();workspace.disposeJournal?.();workspace.disposeMedia?.();workspace.disposeVlogs?.();
 resetMemberSettings();
 $('member-view').hidden=true;$('header-countdown').hidden=true;$('public-view').hidden=false;$('public-nav').hidden=false;$('login-link').hidden=false;$('logout').hidden=true;
 $('module-content').replaceChildren();$('module-nav').replaceChildren();$('mobile-nav').replaceChildren();$('menu-toggle').setAttribute('aria-controls','public-nav');
 $('login-form').hidden=false;$('pending-membership').hidden=true;workspace.closeMenu();message(notice);
}
function pendingScreen(){
 setGamesBlocked(true);
 clearOfflineSnapshot();clearVaults();clearStatsVault();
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
 if(profile.role==='visitor'){clearOfflineSnapshot();clearVaults();clearStatsVault();setGamesBlocked(true);}
 try {
  const config=await fetchMemberSettings();
  if(stamp!==generation||session?.id!==uid)return;
  acceptSettings(config);
 }catch{if(stamp!==generation)return;}
 incoming='';disposePublicMap();workspace.showMember();
}
async function login(email,password,persist){
 const stamp=++generation;
 const actor=await Auth.signIn(email,password,persist);
 if(stamp!==generation)return;
 session=actor;
 await loadProfile();
}
export async function logout(scope='local'){
 if(workspace.mayLeaveJournal&&!workspace.mayLeaveJournal())return;
 if(workspace.mayLeaveMedia&&!workspace.mayLeaveMedia())return;
 if(workspace.mayLeaveVlogs&&!workspace.mayLeaveVlogs())return;
 if(globalThis.indexedDB){try{const games=await readGamesVault();if(games&&!confirm('La déconnexion efface le pack de jeux et ses découvertes non synchronisées. Continuer ?'))return;}catch{if(!confirm('Le stockage des jeux n’a pas pu être vérifié. Continuer ?'))return}}
 if(readStatsVault()&&!confirm('La déconnexion efface le coffre de statistiques et ses modifications non synchronisées. Continuer ?'))return;
 if(readOfflineSnapshot()&&!confirm('La déconnexion efface le carnet local et toutes ses modifications non synchronisées. Synchronise-les avant de te déconnecter. Continuer ?'))return;
 if(profile?.id&&hasVault(profile.id)&&!confirm('La déconnexion efface le brouillon GPS chiffré de cet appareil. Si nécessaire, annule et exporte le GPX avant de te déconnecter. Continuer ?'))return;
 if(profile?.id&&globalThis.indexedDB){try{const ids=await photoKeys(profile.id);if(ids.length&&!confirm("Effacer "+ids.length+" brouillon(s) photo non synchronisé(s) et se déconnecter ?"))return;await Promise.all(ids.map(removePhoto))}catch{if(!confirm("Effacement des copies photo non confirmé. Continuer la déconnexion ?"))return}}
 if(globalThis.indexedDB){try{await clearGamesVault();setGamesBlocked(false)}catch{setGamesBlocked(true);if(!confirm('Effacement du coffre Jeux non confirmé. La lecture hors connexion est bloquée sur cet appareil. Continuer ?'))return}}
 clearOfflineSnapshot();clearVaults();clearStatsVault();generation++;session=null;profile=null;incoming='';publicScreen('Tu es déconnecté.');location.hash='connexion';
 try{await Auth.signOut(scope)}catch{message('Session locale fermée ; révocation distante non confirmée.');}
}
async function refreshAccess(){
 if(!session||signInPending||checkPending||(workspace.gpsOpen?.()&&globalThis.navigator?.onLine===false))return;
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
   if(profile?.role==='visitor'){clearOfflineSnapshot();clearVaults();clearStatsVault();setGamesBlocked(true);}
   if(!profile?.active||!Object.hasOwn(ROLE_LABEL,profile.role))pendingScreen();
   else{workspace.onAccessChanged()}
  }
  if(profile?.active){
   try{
    const config=await fetchMemberSettings();
    if(stamp===generation && profile?.active && config.revision!==settings.revision){
     acceptSettings(config);workspace.onAccessChanged();
    }
   }catch{/* Une panne de configuration n'annule pas les droits SQL. */}
  }
 }catch(err){
  if(stamp===generation){generation++;Auth.clear();session=null;profile=null;publicScreen('Session à vérifier. Reconnecte-toi.');}
 }finally{checkPending=false}
}

async function restore(){
 $('submit-login').disabled=true;
 const stamp=generation;
 try{const actor=await Auth.restore();if(stamp!==generation)return;session=actor;if(session)await loadProfile()}
 catch(err){if(stamp===generation){Auth.clear();session=null;profile=null;publicScreen('Session précédente non disponible. Reconnecte-toi.')}}
 finally{$('submit-login').disabled=false}
}


export function initSession(workspaceApi) {
    workspace = workspaceApi;
  const fromHash=location.hash.match(/^#invite=([a-f0-9]{64})$/);
  if(fromHash){incoming=fromHash[1];history.replaceState(null,'',location.pathname+location.search+'#connexion');}
  if(incoming)message('Invitation détectée. Connecte-toi avec le compte fourni par ton administrateur.');
  if(!Auth.supportsRemember)$('remember-session').disabled=true;
  $('show-password').onclick=()=>{
   const visible=$('password').type==='password';
   $('password').type=visible?'text':'password';
   $('show-password').textContent=visible?'Masquer':'Afficher';$('show-password').setAttribute('aria-pressed',String(visible));$('show-password').setAttribute('aria-label',visible?'Masquer le mot de passe':'Afficher le mot de passe');
  };
  $('login-form').onsubmit=async e=>{
   e.preventDefault();if(signInPending)return;
   signInPending=true;$('submit-login').disabled=true;message('Connexion en cours…');
   try{await login($('email').value.trim(),$('password').value,$('remember-session').checked);$('email').value='';}
   catch(err){Auth.clear();session=null;profile=null;publicScreen(readable(err));}
   finally{$('password').value='';$('password').type='password';$('show-password').textContent='Afficher';$('show-password').setAttribute('aria-pressed','false');$('show-password').setAttribute('aria-label','Afficher le mot de passe');signInPending=false;$('submit-login').disabled=false;}
  };
  $('logout').onclick=()=>logout();$('pending-logout').onclick=()=>logout();
  $('redeem-form').onsubmit=async e=>{
   e.preventDefault();const code=$('invite-code').value.trim().toLowerCase();
   if(!session||profile||!invitationPattern.test(code)){$('redeem-message').textContent='Code invalide.';return}
   $('redeem-button').disabled=true;
   try{await Auth.rpc('loulous_redeem_invite',{p_code:code});incoming='';$('invite-code').value='';await loadProfile();}
   catch(err){$('redeem-message').textContent=readable(err)}
   finally{$('redeem-button').disabled=false}
  };
  setInterval(()=>{if(!document.hidden)refreshAccess()},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAccess()});
  window.addEventListener('storage',e=>{if(e.key==='loulous.session.v3'&&Auth.remembered&&e.newValue===null&&session){setGamesBlocked(true);clearVaults();clearStatsVault();generation++;Auth.clear();session=null;profile=null;publicScreen('Session terminée sur cet appareil.')}});
  window.addEventListener('online',()=>{if(workspace.gpsOpen?.())void refreshAccess()});
  window.addEventListener('offline',()=>{
    if(workspace.gpsOpen?.()&&profile?.active&&['administrator','super_admin'].includes(profile.role))return;
    if(session||signInPending||Auth.active){
      generation++;Auth.clear();session=null;profile=null;incoming='';
      publicScreen('Connexion perdue. Reconnecte-toi quand Internet revient.');
    }
  });
  return restore();
}
