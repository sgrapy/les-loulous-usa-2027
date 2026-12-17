import { create } from '../../utils/dom.js?v=0.6.12';
import { button, section, statusNode } from '../../components/account-ui.js?v=0.6.12';
import { profile, session } from '../../core/session.js?v=0.6.12';
import { Auth } from '../../services/auth.js?v=0.6.12';
import { CONFIG } from '../../config.js?v=0.6.12';

export function renderServices(box) {
  if(profile?.role!=='super_admin')return;
  const card=section(box,'Services et stockage','Contrôles réels à la demande, sans transfert ni suppression de fichiers.');
  const results=create('div','service-grid');
  function tile(name){
    const group=create('div','service-card'),state=statusNode(),detail=create('p','hint','À tester');
    state.textContent='Non vérifié';group.append(create('h3','',name),state,detail);results.append(group);
    return {state,detail};
  }
  const auth=tile('Supabase Auth'),db=tile('PostgreSQL / RLS'),b2=tile('Backblaze B2'),pwa=tile('Application installable');
  function state(t,ok,detail){t.state.textContent=ok?'OK':'Non validé';t.state.dataset.result=ok?'ok':'fail';t.detail.textContent=detail;}
  async function check(){
    run.disabled=true;
    [auth,db,b2].forEach(t=>{t.state.textContent='Test en cours…';t.state.dataset.result='';});
    try{
      const user=await Auth.user();
      state(auth,user.id===session?.id,'Identité confirmée par Auth.');
    }catch{state(auth,false,'Impossible de vérifier le compte.');}
    try{
      const rows=await Auth.select('loulous_access_probe','?select=scope');
      let denied=false;try{await Auth.anonymousProbe()}catch(e){denied=[401,403].includes(e.status);}
      state(db,rows.map(r=>r.scope).sort().join(',')==='member,super_admin,traveler'&&denied,'Sonde de droits du super-administrateur et refus anonyme.');
    }catch{state(db,false,'Lecture de la sonde indisponible.');}
    try{
      const r=await Auth.backblazeStatus();
      if(!r?.ok||!Array.isArray(r.files))throw new Error('B2');
      const bytes=r.files.reduce((sum,f)=>sum+(Number.isFinite(f.size)&&f.size>=0?f.size:0),0);
      state(b2,true,r.files.length+' fichier(s) de test listé(s) · '+(bytes/1048576).toFixed(2)+' Mio. Préfixe de test uniquement, maximum 100 objets : pas le total du bucket.');
    }catch(e){state(b2,false,e.status===403?'Compte ou origine non autorisé par b2-test. Utilise le compte et le site en ligne validés.':'Fonction B2 inaccessible. Vérifie le diagnostic technique.');}
    run.disabled=false;
  }
  const controlled=typeof navigator!=='undefined'&&!!navigator.serviceWorker?.controller;
  state(pwa,controlled,controlled?'Service worker actif pour cette page.':'Non contrôlé : première visite, navigateur non compatible ou développement local.');
  const run=button('Tester les services',check);
  const links=create('div','admin-shortcuts');
  for(const [name,url] of [
    ['Diagnostic technique','./diagnostic/'],
    ['Tableau de bord Supabase', 'https://supabase.com/dashboard/project/'+new URL(CONFIG.url).hostname.split('.')[0]],
    ['Plafonds et alertes Backblaze','https://secure.backblaze.com/b2_caps_alerts.htm']
  ]){
    const a=create('a','btn outline',name);a.href=url;
    if(url.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer';}
    links.append(a);
  }
  card.append(results,run,create('p','hint','Le volume global du bucket, les quotas et les dépenses ne sont pas calculés par cette application. Consulte les tableaux de bord fournisseurs. Aucun test automatique périodique n’est lancé.'),links);
}
