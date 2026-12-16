import {renderMapPacks} from '../offline-maps/ui.js';
import {create} from '../../utils/dom.js';
import {field,button,statusNode} from '../../components/account-ui.js';
import {profile} from '../../core/session.js';
import {encryptSnapshot,readOfflineSnapshot,storeOfflineSnapshot,clearOfflineSnapshot} from '../../services/offline.js';
export function renderOfflineSettings(box,snapshot){
 const card=create('div','prep-card'),status=statusNode();
 const [label,phrase]=field('Phrase secrète locale (12 caractères minimum)','input',{type:'password',minLength:12,maxLength:256,autocomplete:'new-password'});
 const [label2,repeat]=field('Confirmer la phrase','input',{type:'password',autocomplete:'new-password'});
 const link=create('a','btn outline','Ouvrir la consultation locale');link.href='./offline.html';
 const save=button('Créer ou renouveler la copie',async()=>{
  if(phrase.value.length<12||phrase.value!==repeat.value){status.textContent='Les phrases doivent être identiques et suffisamment longues.';return}
  if(!confirm('Appareil personnel uniquement : la copie restera accessible avec cette phrase même hors connexion. Continuer ?'))return;
  const secret=phrase.value;phrase.value='';repeat.value='';save.disabled=true;status.textContent='Chiffrement en cours…';
  try{const encrypted=await encryptSnapshot(snapshot,secret);if(!card.isConnected||!profile?.active||!['administrator','super_admin'].includes(profile.role))return;
   storeOfflineSnapshot(encrypted);status.textContent='Copie chiffrée enregistrée pour 7 jours. Révision '+snapshot.revision+'.';
  }catch(e){status.textContent='Copie non enregistrée : '+e.message;}finally{save.disabled=false}
 });
 card.append(create('h3','','Consultation hors connexion'),create('p','','Copie locale chiffrée, en lecture seule, valable 7 jours. Choisis une phrase longue et unique, différente du mot de passe du compte. Aucun jeton ni média n’est inclus.'),create('p','hint','Sur un appareil hors ligne, une suspension distante ne peut pas retirer la copie. La déconnexion explicite efface la copie locale. Renouvelle-la avant ton départ.'),create('p','hint',readOfflineSnapshot()?'Une copie locale existe.':'Aucune copie locale.'),label,label2,save,link,button('Effacer la copie locale',()=>{clearOfflineSnapshot();status.textContent='Copie effacée.'},'btn outline'),status);
 box.append(card);renderMapPacks(box,{download:true});
}
