import {Auth} from '../../services/auth.js?v=0.8.26';
import {profile} from '../../core/session.js?v=0.8.26';
import {create} from '../../utils/dom.js?v=0.8.26';
import {button,field,selectField} from '../../components/account-ui.js?v=0.8.26';
import {CATEGORIES,RIGHTS,sourceError} from '../statistics/daily-model.js?v=0.8.26';
let generation=0;
export function disposeStatsRights(){generation++}
export async function renderStatsRights(box){
 const run=++generation,uid=profile?.id,root=create('section','statistics-root');
 const live=()=>root.isConnected&&generation===run&&profile?.active&&profile.role==='super_admin'&&profile.id===uid;
 if(profile?.role!=='super_admin'||!profile.active)return;
 root.append(create('h2','','Autorisations statistiques'),create('p','hint','Droits par membre et catégorie. Le droit Famille permet de consulter les valeurs validées volontairement partagées entre voyageurs. Les relevés personnels bruts et les objectifs privés restent réservés au propriétaire, même pour le super-administrateur. Les exports et copies locales exigent les droits Consulter et Exporter ; certaines catégories restent exclues.'));box.append(root);
 const status=create('p','form-message','Chargement…');status.setAttribute('role','status');root.append(status);
 let data;try{data=await Auth.rpc('loulous_stats_manage')}catch(e){if(live())status.textContent=sourceError(e);return}if(!live())return;
 status.textContent='';const members=data.members||[];
 if(!members.length){status.textContent='Aucun autre membre.';return}
 const [lm,cm]=selectField('Membre',members.map(m=>[m.id,(m.name||m.id)+' · '+m.role+(m.active?'':' (suspendu)')]),members[0].id);
 const panel=create('div','account-panel');root.append(lm,panel);
 const draw=()=>{panel.replaceChildren();const member=members.find(m=>m.id===cm.value);if(!member)return;
 if(!member.active){panel.append(create('p','hint','Compte suspendu : aucun accès. Réactive le compte avant de modifier ses droits.'));return}
 for(const [category,label] of Object.entries(CATEGORIES)){
  const entry=member.permissions[category],section=create('div','stats-permission-row');section.append(create('h3','',label));
  const controls=create('div','stats-permission-controls'),inputs={};
  for(const [key,name] of Object.entries(RIGHTS)){
   const restricted=member.role==='visitor'&&(['create','update','delete'].includes(key)||['personal','gps'].includes(category));
   const [l,c]=field(name,'input',{type:'checkbox',checked:entry.rights.includes(key),disabled:restricted});inputs[key]=c;controls.append(l);
  }
  const msg=create('p','hint'),save=button('Appliquer',async()=>{if(!live())return;const rights=Object.keys(inputs).filter(k=>inputs[k].checked);
   if(rights.length&&!rights.includes('read')){msg.textContent='La consultation est nécessaire pour les autres droits.';return}
   if(!confirm('Appliquer ces droits pour '+(member.name||'ce membre')+' ?'))return;
   save.disabled=true;cm.disabled=true;try{const revision=await Auth.rpc('loulous_stats_grant',{p_member:member.id,p_category:category,p_rights:rights,p_revision:entry.revision});if(!live())return;entry.rights=rights;entry.revision=revision;msg.textContent='Droits enregistrés.'}catch(e){if(live())msg.textContent=sourceError(e)}finally{if(live()){save.disabled=false;cm.disabled=false}}},'btn outline');
  section.append(controls,save,msg);panel.append(section);
 }
 };
 cm.onchange=draw;draw();
 root.append(button('Actualiser les droits et l’historique',()=>{if(live()){box.replaceChildren();void renderStatsRights(box)}},'btn outline'));
 const history=create('details','account-panel');history.append(create('summary','','Historique des permissions (50 dernières modifications)'));
 for(const a of data.audit||[]){const member=members.find(m=>m.id===a.member);history.append(create('p','',(member?.name||a.member)+' · '+(CATEGORIES[a.category]||a.category)+' · '+new Date(a.at).toLocaleString('fr-FR')+' : '+(a.before_rights.map(r=>RIGHTS[r]).join(', ')||'Aucun')+' → '+(a.after_rights.map(r=>RIGHTS[r]).join(', ')||'Aucun')))}
 root.append(history);
}
