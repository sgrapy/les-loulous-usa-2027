import {renderMapPacks} from '../offline-maps/ui.js?v=0.6.12';
import {create} from '../../utils/dom.js?v=0.6.12';
import {field,selectField,button,statusNode} from '../../components/account-ui.js?v=0.6.12';
import {profile} from '../../core/session.js?v=0.6.12';
import {loadPlan,savePlan,planError} from '../../services/plan.js?v=0.6.12';
import {makeOfflineDraft,encryptDraft,decryptDraft,offlineVersion,readOfflineSnapshot,compareStoreOffline,draftLock,clearOfflineSnapshot,VALID_DAYS} from '../../services/offline.js?v=0.6.12';
import {pendingChanges,mergeOffline} from './offline-merge.js?v=0.6.12';

export function renderOfflineSettings(box,snapshot,{onSync=()=>{}}={}){
 const card=create('div','prep-card'),status=statusNode(),preview=create('div','prep-card'),summary=create('p','hint');
 const uid=profile?.id,live=()=>card.isConnected&&profile?.active&&profile.id===uid&&['administrator','super_admin'].includes(profile.role);
 const [label,phrase]=field('Phrase secrète locale (12 caractères minimum)','input',{type:'password',minLength:12,maxLength:256,autocomplete:'off'});
 const [label2,repeat]=field('Confirmer la phrase (création seulement)','input',{type:'password',autocomplete:'off'});
 const [daysLabel,days]=selectField('Validité du coffre',VALID_DAYS.map(n=>[String(n),n+' jours']),'7');
 const link=create('a','btn outline','Ouvrir le carnet local');link.href='./offline.html?v=0.6.12';
 let context=null,busy=false,epoch=0,timer=null;
 const reset=()=>{epoch++;context=null;preview.replaceChildren();preview.hidden=true;phrase.value='';repeat.value='';clearTimeout(timer);};
 const refresh=()=>{const raw=readOfflineSnapshot();summary.textContent=raw?(offlineVersion(raw)===2?'Coffre modifiable présent':'Ancienne copie en lecture seule')+' · '+Math.ceil(raw.length/1024)+' Kio chiffrés.':'Aucune copie locale.';createBtn.disabled=busy||!!raw;prepBtn.disabled=busy||offlineVersion(raw)!==2;erase.disabled=busy||!raw;};
 function begin(){busy=true;refresh();}
 function end(){busy=false;refresh();}
 const createBtn=button('Créer le coffre modifiable',async()=>{
  if(busy||!live())return;
  if(phrase.value.length<12||phrase.value!==repeat.value){status.textContent='Les phrases doivent être identiques et suffisamment longues.';return;}
  if(!confirm('Appareil personnel uniquement. Créer une copie privée chiffrée ?'))return;
  const secret=phrase.value,validity=Number(days.value);reset();const stamp=epoch;begin();status.textContent='Préparation du coffre…';
  try{const latest=await loadPlan();const raw=await encryptDraft(makeOfflineDraft(latest,uid,validity),secret);
   await draftLock(()=>{if(!live()||stamp!==epoch)throw Error('Opération annulée.');compareStoreOffline(null,raw);});
   if(live()){onSync(latest);status.textContent='Coffre créé. Tu peux modifier le carnet sans Internet.';}
  }catch(e){if(live())status.textContent=planError(e);}finally{end();}
 });
 const prepBtn=button('Préparer la synchronisation',async()=>{
  if(busy||!live())return;
  const secret=phrase.value,raw=readOfflineSnapshot();reset();const stamp=epoch;begin();status.textContent='Lecture locale et comparaison serveur…';
  try{
   const draft=await decryptDraft(raw,secret,{allowExpired:true});
   if(draft.owner!==uid)throw Error('Ce coffre appartient à un autre compte.');
   if(!live()||stamp!==epoch)return;
   const remote=await loadPlan();if(!live()||stamp!==epoch)return;
   if(readOfflineSnapshot()!==raw)throw Error('Le coffre a changé. Recommence.');
   context={raw,draft,remote,secret,choices:{}};timer=setTimeout(()=>{reset();status.textContent='Prévisualisation verrouillée. Saisis de nouveau la phrase.';},300000);
   display();status.textContent='Comparaison prête. Aucun changement envoyé.';
  }catch(e){reset();if(live())status.textContent=planError(e);}finally{end();}
 });
 function display(){
  if(!context)return;preview.hidden=false;preview.replaceChildren();
  const c=context,changes=pendingChanges(c.draft.base.document,c.draft.document);
  preview.append(create('h3','','Prévisualisation de la synchronisation'),create('p','hint',changes.length+' fiche(s) modifiée(s) localement · révision locale '+c.draft.base.revision+' / serveur '+c.remote.revision));
  const list=create('ul');for(const ch of changes)list.append(create('li','',ch.type+' · '+ch.title));preview.append(list);
  let result;
  // Récupérer toutes les divergences au départ, garder les choix visibles même après résolution.
  try{
   const first=mergeOffline(c.draft.base.document,c.draft.document,c.remote.document);
   if(first.conflicts.length)preview.append(create('p','prep-warning','Choisis quelle valeur conserver pour chaque divergence.'));
   for(const conflict of first.conflicts){
    const row=create('div','prep-card');row.append(create('h4','',conflict.title+' · '+conflict.field),create('p','prep-notes','Local : '+JSON.stringify(conflict.local)),create('p','prep-notes','Serveur : '+JSON.stringify(conflict.server)));
    const [l,s]=selectField('Valeur à conserver',[['','Choisir…'],['local','Locale'],['server','Serveur']],c.choices[conflict.key]||'');
    s.onchange=()=>{c.choices[conflict.key]=s.value;display();};row.append(l);preview.append(row);
   }
   result=mergeOffline(c.draft.base.document,c.draft.document,c.remote.document,c.choices);
  }catch(e){preview.append(create('p','prep-warning','Fusion incompatible : '+e.message+'. Aucune donnée envoyée.'));return;}
  const apply=button('Valider et synchroniser',async()=>{
   if(busy||!live()||context!==c||!result.document)return;
   if(!confirm('Appliquer les changements sélectionnés au carnet partagé puis renouveler le coffre ?'))return;
   const stamp=epoch;begin();apply.disabled=true;status.textContent='Synchronisation…';let serverSaved=false;
   try{
    await draftLock(async()=>{
     if(!live()||stamp!==epoch||readOfflineSnapshot()!==c.raw)throw Error('Le coffre ou la session a changé. Recommence.');
     let next;
     // Même sans modification, relire la révision pour ne pas renouveler une copie obsolète.
     if(pendingChanges(c.remote.document,result.document).length){next=await savePlan(result.document,c.remote.revision);serverSaved=true;}
     else {next=await loadPlan();if(next.revision!==c.remote.revision)throw Error('Le serveur a changé. Prévisualise à nouveau.');}
     const encrypted=await encryptDraft(makeOfflineDraft(next,uid,c.draft.days),c.secret);
     if(!live()||stamp!==epoch)throw Error('Session ou prévisualisation fermée.');
     compareStoreOffline(c.raw,encrypted);onSync(next);
    });
    reset();if(live())status.textContent='Synchronisation confirmée. Aucune modification locale en attente.';
   }catch(e){reset();if(live())status.textContent=(serverSaved?'Serveur enregistré, mais coffre non actualisé. Réessaie sans effacer le coffre. ':'Coffre conservé. ')+planError(e);}
   finally{end();}
  });
  apply.disabled=!result.document;preview.append(create('p','hint',result.document?'Fusion compatible. Confirme pour envoyer.':'Des choix restent nécessaires.'),apply,button('Annuler',()=>{reset();status.textContent='Aucun changement envoyé.';},'btn outline'));
 }
 const erase=button('Effacer la copie locale',async()=>{
  if(busy||!confirm('Effacer définitivement le coffre, y compris les modifications non synchronisées ?'))return;
  const raw=readOfflineSnapshot();reset();begin();try{await draftLock(()=>{if(readOfflineSnapshot()!==raw)throw Error('Le coffre a changé. Recommence.');clearOfflineSnapshot();});status.textContent='Copie effacée.';}catch(e){status.textContent=e.message;}finally{end();}
 },'btn outline');
 const onHide=()=>{if(document.hidden){reset();if(card.isConnected)status.textContent='Prévisualisation verrouillée.';}if(!card.isConnected)document.removeEventListener('visibilitychange',onHide);};
 document.addEventListener('visibilitychange',onHide);
 if(typeof MutationObserver!=='undefined'){const observer=new MutationObserver(()=>{if(!card.isConnected){reset();document.removeEventListener('visibilitychange',onHide);observer.disconnect();}});observer.observe(document.body,{childList:true,subtree:true});}
 card.append(create('h3','','Carnet modifiable hors connexion'),create('p','','Copie chiffrée sur cet appareil : planning, tâches, notes et lieux. Les modifications restent locales jusqu’à validation de la synchronisation.'),create('p','hint','Phrase unique, différente du mot de passe du compte. Aucun jeton ni média inclus. Une suspension distante ne peut effacer immédiatement un appareil hors ligne. Une déconnexion explicite efface le coffre.'),summary,daysLabel,label,label2,createBtn,link,prepBtn,erase,status,preview);
 preview.hidden=true;box.append(card);refresh();renderMapPacks(box,{download:true});
}
