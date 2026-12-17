import { create } from '../../utils/dom.js?v=0.6.12';
import { section, statusNode, button } from '../../components/account-ui.js?v=0.6.12';
import { profile } from '../../core/session.js?v=0.6.12';
import { Auth } from '../../services/auth.js?v=0.6.12';
import { settings, settingsAvailable, OPTIONAL_MODULES } from '../../services/settings.js?v=0.6.12';

const format = n => Number.isInteger(n) && n>=0 ? n.toLocaleString('fr-FR') : '—';
const stat=(label,n)=>{
  const el=create('div','admin-stat');
  el.append(create('span','hint',label),create('strong','',format(n)));return el;
};
export async function renderAdminDashboard(box,list,openModule) {
  if(profile?.role!=='super_admin')return;
  const panel=section(box,'Tableau de bord','État du voyage, comptes et configuration.');
  const status=statusNode(),stats=create('div','admin-stats'),history=create('div','audit-list');
  const shortcuts=create('div','admin-shortcuts'),search=create('input','account-control');
  search.placeholder='Rechercher un outil…';search.setAttribute('aria-label','Rechercher un outil');
  function filter(){
    const query=search.value.trim().toLocaleLowerCase('fr-FR');
    const cards=list.slice(1).filter(x=>(x[2]+' '+x[3]).toLocaleLowerCase('fr-FR').includes(query));
    shortcuts.replaceChildren(...cards.map(x=>{
      const b=button(x[1]+' '+x[2],()=>openModule(x[0],true),'btn outline');return b;
    }));
    if(!cards.length)shortcuts.append(create('p','hint','Aucun outil correspondant.'));
  }
  search.oninput=filter;filter();
  const refresh=button('Actualiser',load,'btn outline');
  panel.append(status,stats,refresh,create('h3','','Accès rapides'),search,shortcuts,create('h3','','Dernières modifications des réglages'),history);
  async function load(){
    refresh.disabled=true;status.textContent='Chargement…';
    try{
      const data=await Auth.rpc('loulous_admin_overview');
      if(!panel.isConnected||profile?.role!=='super_admin')return;
      stats.replaceChildren(stat('Membres',data.members),stat('Actifs',data.active),stat('Suspendus',data.suspended),
        stat('Visiteurs actifs',data.visitors),stat('Voyageurs actifs',data.travelers),stat('Super-admins actifs',data.superadmins),
        stat('Invitations valides',data.invites),stat('Rubriques visibles',settingsAvailable?Object.keys(OPTIONAL_MODULES).length-settings.disabled.length:null));
      const labels={title:'Nom du site',intro:'Introduction',welcome:'Message membres',disabled:'Visibilité des modules'};
      history.replaceChildren();
      for(const row of data.changes||[]){
        history.append(create('p','audit-entry',new Date(row.created_at).toLocaleString('fr-FR')+' · révision '+row.revision+' · '+row.changed.map(x=>labels[x]||x).join(', ')));
      }
      if(!history.children.length)history.append(create('p','hint','Aucune modification de configuration enregistrée.'));
      status.textContent='Données chargées à '+new Date().toLocaleTimeString('fr-FR')+'.';
    }catch{status.textContent='Données indisponibles. Vérifie la migration SQL et la connexion.';}
    finally{refresh.disabled=false;}
  }
  await load();
}
