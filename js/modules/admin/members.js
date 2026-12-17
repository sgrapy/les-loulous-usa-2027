import { Auth } from '../../services/auth.js?v=0.6.12';
import { $, create } from '../../utils/dom.js?v=0.6.12';
import { readable } from '../../utils/errors.js?v=0.6.12';
import { field, selectField, button, section, statusNode } from '../../components/account-ui.js?v=0.6.12';
import { profile, session } from '../../core/session.js?v=0.6.12';
import { ROLE_LABEL } from '../../core/permissions.js?v=0.6.12';

export async function renderMembers(box, renderWorkspace){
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
