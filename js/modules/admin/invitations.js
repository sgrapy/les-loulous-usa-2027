import { Auth } from '../../services/auth.js?v=0.6.12';
import { $, create } from '../../utils/dom.js?v=0.6.12';
import { readable } from '../../utils/errors.js?v=0.6.12';
import { field, button, section, statusNode } from '../../components/account-ui.js?v=0.6.12';
import { profile } from '../../core/session.js?v=0.6.12';
import { canInvite } from '../../core/permissions.js?v=0.6.12';
import { invitationPattern } from '../../core/validation.js?v=0.6.12';
import { CONFIG } from '../../config.js?v=0.6.12';

export async function renderInvites(box){
 if(!canInvite(profile))return;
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
   const url=new URL(CONFIG.siteUrl);url.hash='invite='+code;
   const input=create('input','account-control');input.value=url.href;input.readOnly=true;input.setAttribute('aria-label','Lien d’invitation');
   result.append(create('strong','','Copie ce lien maintenant : il ne sera plus affichable ensuite.'),input,button('Copier le lien',async()=>{try{await navigator.clipboard.writeText(input.value);status.textContent='Lien copié.'}catch{input.select();status.textContent='Copie manuellement le lien sélectionné.'}}));
   status.textContent='Invitation créée.';await list();
  }catch(err){status.textContent=readable(err)}finally{submit.disabled=false}
 };
 try{await list()}catch(e){status.textContent=readable(e)}
}
