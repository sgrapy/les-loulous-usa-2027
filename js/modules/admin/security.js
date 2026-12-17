import { Auth } from '../../services/auth.js?v=0.6.12';
import { $, create } from '../../utils/dom.js?v=0.6.12';
import { readable } from '../../utils/errors.js?v=0.6.12';
import { button, section, statusNode } from '../../components/account-ui.js?v=0.6.12';
import { profile } from '../../core/session.js?v=0.6.12';

export function renderSecurity(box){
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
