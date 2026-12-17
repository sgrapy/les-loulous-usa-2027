import { $, create } from '../../utils/dom.js?v=0.6.12';
import { field, button, section, statusNode } from '../../components/account-ui.js?v=0.6.12';
import { profile } from '../../core/session.js?v=0.6.12';
import { settings, settingsAvailable, OPTIONAL_MODULES, saveSettings, acceptSettings, fetchMemberSettings } from '../../services/settings.js?v=0.6.12';

function setup(box,title,description,render) {
  const card = section(box,title,description);
  if (!settingsAvailable) {
    const status = statusNode();
    status.textContent = 'Configuration indisponible. Vérifie la migration SQL et ta connexion.';
    card.append(status,button('Réessayer',async()=>{
      try {const data=await fetchMemberSettings();if(card.isConnected && profile?.role==='super_admin'){acceptSettings(data);render();}}
      catch {status.textContent='Impossible de charger la configuration.';}
    }));
    return null;
  }
  return card;
}
function submitForm(card,form,collect,render) {
  const snapshot = settings, status = statusNode();
  const submit = create('button','btn','Enregistrer');
  submit.type='submit';form.append(submit,status);
  form.onsubmit=async event=>{
    event.preventDefault();
    if(submit.disabled)return;
    submit.disabled=true;
    status.textContent='Enregistrement…';
    try {
      const result=await saveSettings({...snapshot,...collect()},snapshot.revision);
      if(!card.isConnected || profile?.role!=='super_admin')return;
      acceptSettings(result);render();
      $('access-notice').textContent='Réglages enregistrés.';
    }catch(error){
      status.textContent=error.code==='SETTINGS_CONFLICT'?'Les réglages ont changé ailleurs. Recharge avant de recommencer.':error.status===403?'Accès refusé par le serveur.':'Enregistrement impossible. Vérifie la connexion et les valeurs.';
    }finally{submit.disabled=false;}
  };
  card.append(form);
}
export function renderSiteSettings(box,render) {
  if(profile?.role!=='super_admin')return;
  const card=setup(box,'Réglages du site','Personnalise le texte public et le message d’accueil des membres. Les dates, le logo US 27 et le visuel restent ceux du voyage.',render);
  if(!card)return;
  const form=create('form','account-form');
  const [titleL,title]=field('Nom public du site','input',{value:settings.title,maxLength:60,required:true});
  const [introL,intro]=field('Introduction publique','textarea',{value:settings.intro,maxLength:300,required:true,rows:4});
  const [welcomeL,welcome]=field('Message aux membres','textarea',{value:settings.welcome,maxLength:200,required:true,rows:3});
  form.append(create('p','hint','Le nom et l’introduction sont visibles de tous. Ne saisis aucune information personnelle, adresse ou réservation.'),titleL,introL,welcomeL);
  submitForm(card,form,()=>({title:title.value.trim(),intro:intro.value.trim(),welcome:welcome.value.trim()}),render);
  card.append(button('Préférences graphiques de cet appareil',()=>$('appearance').showModal(),'btn outline'));
}
export function renderModuleSettings(box,render) {
  if(profile?.role!=='super_admin')return;
  const card=setup(box,'Gestion des modules','Affiche ou masque les futures rubriques dans les espaces visiteur et voyageur. L’administration, les profils et les invitations restent accessibles.',render);
  if(!card)return;
  const form=create('form','account-form'),inputs=[];
  for(const [id,label] of Object.entries(OPTIONAL_MODULES)){
    const [row,input]=field(label,'input',{type:'checkbox',checked:!settings.disabled.includes(id)});
    row.className='module-setting';inputs.push([id,input]);form.append(row);
  }
  form.append(create('p','hint','Ces interrupteurs gèrent la navigation ; ils ne changent ni les rôles ni les règles RLS. Les modules métier à venir devront appliquer séparément les contrôles d’accès serveur.'));
  submitForm(card,form,()=>({disabled:inputs.filter(([,input])=>!input.checked).map(([id])=>id)}),render);
}
