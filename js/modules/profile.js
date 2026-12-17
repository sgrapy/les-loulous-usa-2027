import {renderMapPrefs} from './cartography/preferences.js?v=0.6.12';
import { Auth } from '../services/auth.js?v=0.6.12';
import { $, create } from '../utils/dom.js?v=0.6.12';
import { readable } from '../utils/errors.js?v=0.6.12';
import { field, selectField, button, section, statusNode } from '../components/account-ui.js?v=0.6.12';
import { profile, session, setProfile, logout } from '../core/session.js?v=0.6.12';
import { ROLE_LABEL } from '../core/permissions.js?v=0.6.12';

export function renderProfile(box, renderWorkspace){
 const card=section(box,'Mon profil','Personnalise ton identité dans le carnet de voyage.');
 const f=create('form','account-form'),[firstL,first]=field('Prénom','input',{value:profile.first_name,required:true,maxLength:60}),[lastL,last]=field('Nom','input',{value:profile.last_name,maxLength:60});
 const [avatarL,avatar]=selectField('Avatar',[['initials','Initiales'],['sun','☀ Soleil'],['mountain','▲ Montagne'],['road','↔ Route'],['cactus','🌵 Cactus'],['star','★ Étoile']],profile.avatar);
 const status=statusNode(),save=create('button','btn','Enregistrer le profil');save.type='submit';
 const visual=create('div','avatar-preview',profile.avatar==='initials'?(profile.first_name[0]||'?').toUpperCase():({sun:'☀',mountain:'▲',road:'↔',cactus:'🌵',star:'★'}[profile.avatar]||'?'));
 card.append(visual,create('p','',ROLE_LABEL[profile.role]));
 f.append(firstL,lastL,avatarL,save,status);card.append(f);
 f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{const p=await Auth.rpc('loulous_update_profile',{p_first:first.value,p_last:last.value,p_avatar:avatar.value});if(!session||p.id!==session.id)return;setProfile(p);renderWorkspace();$('access-notice').textContent='Profil enregistré.'}catch(err){status.textContent=readable(err)}finally{save.disabled=false}};
 const actions=create('div','account-actions');actions.append(button('Déconnecter tous mes appareils',()=>{if(confirm('Fermer toutes tes sessions de connexion ?'))logout('global')},'btn outline'));
 renderMapPrefs(card,profile.id);
 card.append(actions,create('p','hint','La révocation invalide le renouvellement des sessions ; les jetons déjà émis expirent selon la configuration Supabase. Les véritables photos de profil seront ajoutées au module médias.'));
}
