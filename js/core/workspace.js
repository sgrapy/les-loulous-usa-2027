import {renderGames,disposeGames} from '../modules/games/ui.js?v=0.9.12';
export {disposeGames};
import {renderVlogs,disposeVlogs,mayLeaveVlogs} from '../modules/journal/vlogs.js?v=0.9.12';
import {journalRights} from '../modules/journal/rights.js?v=0.9.12';
import {notices} from '../modules/journal/notices.js?v=0.9.12';
import {renderMedia,disposeMedia,mayLeaveMedia} from '../modules/media/ui.js?v=0.9.12';
export {disposeMedia,mayLeaveMedia,disposeVlogs,mayLeaveVlogs};
import {renderJournalEditor,renderJournalFeed,renderJournalAdmin,disposeJournal,mayLeaveJournal} from '../modules/journal/ui.js?v=0.9.12';
export {disposeJournal,mayLeaveJournal};
import {renderVisitorDays,renderPublished,renderPublicationEditor,renderPublicationAdmin,disposePublications} from '../modules/publications/ui.js?v=0.9.12';
export {disposePublications};
import {renderStatsRights,disposeStatsRights} from '../modules/admin/statistics-rights.js?v=0.9.12';
export {disposeStatsRights};
import {renderGeoSharing} from '../modules/geo-sharing/ui.js?v=0.9.12';
import {renderStatistics,disposeStats} from '../modules/statistics/ui.js?v=0.9.12';
export {disposeStats};
import {renderGPS,disposeGPS,gpsOpen,mayLeaveGPS} from '../modules/gps/ui.js?v=0.9.12';
export {disposeGPS,gpsOpen};
import {renderTrips,disposeTrips} from '../modules/trips/ui.js?v=0.9.12';
export {disposeTrips};
import {renderMap,disposeMap} from '../modules/cartography/ui.js?v=0.9.12';
export {disposeMap};
import {renderPreparation} from '../modules/preparation/ui.js?v=0.9.12';
import { $, create } from '../utils/dom.js?v=0.9.12';
import { profile } from './session.js?v=0.9.12';
import { ROLE_LABEL, allowedSpace, canInvite } from './permissions.js?v=0.9.12';
import { modules, names } from './module-catalog.js?v=0.9.12';
import { setTheme } from '../components/appearance.js?v=0.9.12';
import { renderProfile } from '../modules/profile.js?v=0.9.12';
import { renderMembers } from '../modules/admin/members.js?v=0.9.12';
import { renderInvites } from '../modules/admin/invitations.js?v=0.9.12';
import { renderSecurity } from '../modules/admin/security.js?v=0.9.12';

import { settings } from '../services/settings.js?v=0.9.12';
import { renderAdminDashboard } from '../modules/admin/dashboard.js?v=0.9.12';
import { renderSiteSettings, renderModuleSettings } from '../modules/admin/settings.js?v=0.9.12';
import { renderServices } from '../modules/admin/services.js?v=0.9.12';

const hasSpace = space => allowedSpace(profile, space);
let activeSpace='visitor', activeModule='home';
function navButton(module){
  const [id,icon,label]=module;
  const b=create('button','nav-button');b.type='button';b.dataset.module=id;
  const i=create('span','nav-icon',icon);i.setAttribute('aria-hidden','true');b.append(i,create('span','',label));
  if(activeModule===id)b.setAttribute('aria-current','page');
  b.onclick=()=>openModule(id,true);return b;
}
export function closeMenu(){
  $('public-nav').classList.remove('open');$('sidebar').classList.remove('open');
  $('menu-toggle').setAttribute('aria-expanded','false');
  $('menu-toggle').setAttribute('aria-label','Ouvrir le menu');
}
export function showMember(preserve=false){
  if(!profile?.active)return;
  $('public-view').hidden=true;$('member-view').hidden=false;$('header-countdown').hidden=false;$('public-nav').hidden=true;$('login-link').hidden=true;$('logout').hidden=false;
  $('menu-toggle').setAttribute('aria-controls','sidebar');
  closeMenu();
  if(!preserve){activeSpace=hasSpace('traveler')?'traveler':'visitor';activeModule='home';}
  if(!hasSpace(activeSpace)){activeSpace='visitor';activeModule='home';}
  $('login-form').hidden=false;$('pending-membership').hidden=true;
  $('role-notice').textContent=ROLE_LABEL[profile.role];$('member-greeting').textContent='Bienvenue'+(profile.first_name?' '+profile.first_name:'')+' !';
  $('side-diagnostic').hidden=profile.role!=='super_admin';renderWorkspace();
  // Le hash public ne sert pas à accorder des droits ou à charger des données.
  history.replaceState(null,'',location.pathname+location.search);
  window.scrollTo({top:0,behavior:'instant'});
}
function openModule(id,focus=false,context={}){
  if(!mayLeaveJournal()||!mayLeaveMedia()||!mayLeaveVlogs())return;
  if(gpsOpen()&&(globalThis.navigator?.onLine===false||!mayLeaveGPS()))return;
  if(!hasSpace(activeSpace)||!moduleList().some(m=>m[0]===id))return;
  activeModule=id;renderWorkspace(context);closeMenu();
  if(focus){$('module-content').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});}
}
function moduleList(){return modules[activeSpace].filter(m=>(m[0]!=='invites'||canInvite(profile))&&(activeSpace==='admin'||!settings.disabled.includes(m[0]==='gps'?'trips':m[0])));}
function vlogTabs(box,module,context){const nav=create("div","media-controls vlog-tabs");for(const [v,label] of [[false,"Fil d’actualité"],[true,"Les vlogs de Mathilde"]]){const b=create("button",v===!!context.vlogs?"btn":"btn outline",label);b.type="button";b.setAttribute("aria-pressed",String(v===!!context.vlogs));b.onclick=()=>openModule(module,true,{vlogs:v});nav.append(b)}box.append(nav)}
function renderWorkspace(context={}){
  disposeGames();disposeVlogs();disposeMap();disposeTrips();disposeGPS();disposeStats();disposeStatsRights();disposePublications();disposeJournal();disposeMedia();
  if(!hasSpace(activeSpace))return;
  const list=moduleList();if(!list.some(m=>m[0]===activeModule))activeModule='home';$('space-title').textContent=names[activeSpace];
  document.querySelectorAll('[data-space]').forEach(btn=>{btn.hidden=!hasSpace(btn.dataset.space);btn.setAttribute('aria-pressed',String(btn.dataset.space===activeSpace))});
  $('module-nav').replaceChildren(...list.map(navButton));
  let mobile=activeSpace==='visitor'?['home','map','journal']:activeSpace==='traveler'?['home','planning','photos','map']:['home','members','modules','settings'];
  $('mobile-nav').replaceChildren(...mobile.map(k=>list.find(m=>m[0]===k)).filter(Boolean).map(navButton));
  const box=$('module-content');box.replaceChildren();
  if(activeSpace==='admin'){
    if(activeModule==='journal'){journalRights(box);notices(box,true);renderJournalAdmin(box);renderPublicationAdmin(box);return}
    if(activeModule==='stats-rights'){void renderStatsRights(box);return}
    if(activeModule==='home'){renderAdminDashboard(box,list,openModule);return}
    if(activeModule==='settings'){renderSiteSettings(box,renderWorkspace);return}
    if(activeModule==='modules'){renderModuleSettings(box,renderWorkspace);return}
    if(activeModule==='services'){renderServices(box);return}
  }
  if(activeModule==='games'&&activeSpace==='traveler'){void renderGames(box);return}
  if(activeModule==='games-admin'&&activeSpace==='admin'){void renderGames(box,true);return}
  if(activeModule==='photos'){renderMedia(box,activeSpace);return}
  if(activeModule==='published'&&activeSpace==='traveler'){renderPublished(box);return}
  if(activeModule==='alerts'||activeModule==='interactions'){notices(box);if(profile.role==='administrator'||profile.role==='super_admin')notices(box,true);return}
  if(activeModule==='journal'&&activeSpace==='traveler'){vlogTabs(box,'journal',context);if(context.vlogs){renderVlogs(box,true,context,openModule);return}renderJournalEditor(box);renderJournalFeed(box);renderPublicationEditor(box);return}
  if(activeModule==='journal'&&activeSpace==='visitor'){renderVisitorDays(box,context,openModule);return}
  if(['traveler','visitor'].includes(activeSpace)&&activeModule==='stats'){if(activeSpace==='visitor')renderPublished(box,'metrics');void renderStatistics(box,{space:activeSpace,disabled:settings.disabled});return}
  if(activeSpace==='traveler'&&activeModule==='gps'){renderGPS(box);return}
  if(activeSpace==='traveler'&&activeModule==='trips'){renderTrips(box);return}
  if(activeModule==='geo-sharing'&&['traveler','admin'].includes(activeSpace)){renderGeoSharing(box);return}
  if(activeModule==='map'&&['visitor','traveler','admin'].includes(activeSpace)){renderMap(box,activeSpace==='admin'?'traveler':activeSpace,openModule,undefined,context);return}
  if(activeSpace==='traveler'&&['planning','visits','stays','flights'].includes(activeModule)){renderPreparation(box,activeModule==='visits'?'places':activeModule,{date:context.date,openModule});return}
  if(activeModule==='profile'){renderProfile(box, renderWorkspace);return}
  if(activeModule==='members'){renderMembers(box, renderWorkspace);return}
  if(activeModule==='invites'){renderInvites(box);return}
  if(activeModule==='security'){renderSecurity(box);return}
  if(activeModule==='home'&&activeSpace==='visitor'){
    if(!settings.disabled.includes('journal')){vlogTabs(box,'home',context);if(context.vlogs)renderVlogs(box,false,context,openModule);else renderJournalFeed(box,false,openModule);}
    else box.append(create('p','hint','Les publications sont momentanément désactivées.'));
    return;
  }
  if(activeModule==='home'){
    const hero=create('div','module-hero');
    const title=activeSpace==='visitor'?'Le voyage commence ici.':activeSpace==='traveler'?'Prêts pour la prochaine étape ?':'Les coulisses du voyage.';
    const desc=activeSpace==='visitor'?'Retrouve ici les souvenirs qui seront partagés pendant le voyage.':activeSpace==='traveler'?'Organisation, photos, itinéraires : un espace pour préparer et vivre le road trip.':'Les futurs outils de configuration, de gestion et de contrôle.';
    hero.append(create('h2','',title),create('p','',desc));box.append(hero);
    if(activeSpace==='visitor'&&!settings.disabled.includes('journal'))renderJournalFeed(box,true);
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
    else if(activeModule==='museum'){const b=create('button','btn outline','Prévisualiser la palette sépia');b.onclick=()=>{setTheme('museum');};empty.append(b);}
    else{const b=create('button','btn outline','Revenir à l’accueil');b.onclick=()=>openModule('home',true);empty.append(b);}
    box.append(empty);
  }
}

export function onAccessChanged() {
  if (!hasSpace(activeSpace)) activeSpace = 'visitor';
  showMember(true);
}

export function initWorkspace() {
  $('menu-toggle').onclick=()=>{
    const el=profile?.active?$('sidebar'):$('public-nav');
    const on=!el.classList.contains('open');closeMenu();if(on){el.classList.add('open');$('menu-toggle').setAttribute('aria-expanded','true');$('menu-toggle').setAttribute('aria-label','Fermer le menu');}
  };
  $('public-nav').addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
  document.querySelectorAll('[data-space]').forEach(b=>b.onclick=()=>{
    if(!mayLeaveJournal()||!mayLeaveMedia()||!mayLeaveVlogs())return;
    if(gpsOpen()&&(globalThis.navigator?.onLine===false||!mayLeaveGPS()))return;
    if(!hasSpace(b.dataset.space))return;activeSpace=b.dataset.space;activeModule='home';closeMenu();renderWorkspace();$('module-content').focus({preventScroll:true});
  });
  document.querySelector('.brand').addEventListener('click',e=>{if(profile?.active){e.preventDefault();openModule('home',true);}});

}
