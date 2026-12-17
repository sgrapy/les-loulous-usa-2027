import {Auth} from '../../services/auth.js?v=0.6.12';
import {profile} from '../../core/session.js?v=0.6.12';
import {create} from '../../utils/dom.js?v=0.6.12';
import {button,selectField,field,statusNode} from '../../components/account-ui.js?v=0.6.12';
import {CITIES,STATUSES,AUDIENCES,GEO_ACTIONS,normalizePost,normalizeProjection,geoError} from './model.js?v=0.6.12';
import {drawShared} from './shared.js?v=0.6.12';
const choices=o=>Object.entries(o);
export function renderGeoSharing(box){
 const uid=profile?.id,allowed=()=>profile?.id===uid&&profile?.active&&['administrator','super_admin'].includes(profile.role);
 if(!allowed())return;
 const panel=create('section','geo-panel'),status=statusNode(),content=create('div','geo-content'),preview=create('div','geo-preview'),formHost=create('div','geo-editor');
 const live=()=>panel.isConnected&&allowed();
 let data=null,busy=false,epoch=0;
 const refresh=button('Actualiser',()=>void load(),'btn outline');
 const header=create('div','module-heading');header.append(create('h2','','Confidentialité et partage de la carte'),create('p','','Publie uniquement les villes et statuts que tu souhaites annoncer. Aucun accès au carnet privé n’est accordé.'));
 panel.append(header,create('p','hint','La carte touristique prévue, déjà publique, reste visible. La pause bloque toutes les annonces de progression, pas le parcours illustratif publié lors des versions précédentes. Aucun GPS, hôtel, lien ou texte libre ne peut être envoyé.'),refresh,status,content,formHost,preview);box.append(panel);
 async function load(message=''){
  if(!live()||busy)return;
  const stamp=++epoch;busy=true;refresh.disabled=true;content.replaceChildren();formHost.replaceChildren();preview.replaceChildren();status.textContent='Chargement des autorisations…';
  try{const response=await Auth.rpc('loulous_geo_manage');if(!live()||stamp!==epoch)return;
   if(!response||typeof response.paused!=='boolean'||!Number.isInteger(response.revision)||!Array.isArray(response.posts)||!Array.isArray(response.members)||!Array.isArray(response.audit))throw Error('Réponse de partage inattendue.');
   data=response;draw();status.textContent=message||'Autorisations chargées.';
  }catch(e){if(live())status.textContent=geoError(e);}
  finally{busy=false;refresh.disabled=false;}
 }
 async function write(fn,message){
  if(!live()||busy)return;
  busy=true;refresh.disabled=true;status.textContent='Enregistrement serveur…';let ok=false;
  try{await fn();ok=true;}catch(e){if(live())status.textContent=geoError(e);}
  finally{busy=false;refresh.disabled=false;}
  if(ok&&live())await load(message);
 }
 function memberName(id){const m=data.members.find(m=>m.id===id);return m?(m.name||'Profil sans nom')+' · '+m.id.slice(0,8):'Compte indisponible · '+String(id).slice(0,8);}
 function draw(){
  const state=create('section','geo-control-card');
  state.append(create('h3','',data.paused?'Partage en pause':'Partage actif'),create('p','hint',data.paused?'Aucune annonce ne quitte le serveur. Les paramètres et brouillons sont conservés.':'Les annonces confirmées sont visibles selon chaque audience.'));
  state.append(button(data.paused?'Activer le partage':'Suspendre tout partage de progression',()=>{if(!confirm(data.paused?'Toutes les annonces déjà enregistrées, sauf personnelles, seront visibles selon leurs audiences. Activer ?':'Masquer immédiatement toutes les annonces de progression sur le serveur ?'))return;return write(()=>Auth.rpc('loulous_geo_pause',{p_paused:!data.paused,p_revision:data.revision}),data.paused?'Partage activé.':'Partage suspendu.');},data.paused?'btn':'btn outline'));
  content.append(state,button('Nouvelle annonce',()=>edit(),'btn'));
  const published=create('div','geo-manage-grid');
  for(const p of data.posts){
   const c=create('article','geo-control-card');
   c.append(create('h3','',p.city),create('p','',STATUSES[p.status]||'Statut inconnu'),create('p','hint',AUDIENCES[p.audience]||'Visibilité inconnue'),create('p','hint',p.owner===uid?'Ton annonce':memberName(p.owner)));
   if(p.audience==='selected')c.append(create('p','hint',p.recipients.map(memberName).join(' · ')));
   c.append(button('Modifier',()=>edit(p),'btn outline'),button('Retirer',()=>{if(!confirm('Retirer définitivement cette annonce du partage ?'))return;return write(()=>Auth.rpc('loulous_geo_remove',{p_owner:p.owner,p_city:p.city,p_revision:p.revision}),'Annonce retirée.');},'btn outline'));
   published.append(c);
  }
  if(!data.posts.length)published.append(create('p','hint','Aucune annonce enregistrée.'));
  content.append(published);
  const pCard=create('section','geo-control-card');
  const [modeL,mode]=selectField('Voir comme',[['public','Public'],['visitor','Visiteur connecté (sans accès individuel)'],['traveler','Voyageur (sans accès individuel)'],['member','Un membre précis']],'public');
  const [targetL,target]=selectField('Membre à simuler',[['','Choisir…'],...data.members.map(m=>[m.id,memberName(m.id)])],'');targetL.hidden=true;
  const result=create('div','geo-preview-result'),pmsg=statusNode();let stamp=0;
  mode.onchange=()=>{targetL.hidden=mode.value!=='member';stamp++;result.replaceChildren();pmsg.textContent='';};
  target.onchange=()=>{stamp++;result.replaceChildren();pmsg.textContent='';};
  const run=button('Prévisualiser les annonces',async()=>{
   if(!live()||busy)return;
   if(mode.value==='member'&&!target.value){pmsg.textContent='Sélectionne un membre.';return;}
   const seq=++stamp,generation=epoch;result.replaceChildren();pmsg.textContent='Chargement…';
   try{const response=normalizeProjection(await Auth.rpc('loulous_geo_preview',{p_mode:mode.value,p_member:mode.value==='member'?target.value:null}));if(live()&&seq===stamp&&generation===epoch){drawShared(result,response);pmsg.textContent='Aperçu calculé par le serveur ; aucun droit modifié.';}}
   catch(e){if(live()&&seq===stamp&&generation===epoch)pmsg.textContent=geoError(e);}
  },'btn outline');
  pCard.append(create('h3','','Aperçu des droits de visibilité'),modeL,targetL,run,pmsg,result);preview.append(pCard);
  const history=create('details','geo-control-card');history.append(create('summary','','Historique des 50 dernières opérations autorisées'));
  for(const e of data.audit)history.append(create('p','hint',[new Date(e.at).toLocaleString('fr-FR'),GEO_ACTIONS[e.action],e.city,e.audience?AUDIENCES[e.audience]:'',memberName(e.actor)].filter(Boolean).join(' · ')));
  if(!data.audit.length)history.append(create('p','hint','Aucune opération enregistrée.'));
  preview.append(history);
 }
 function edit(post=null){
  if(!live()||busy)return;
  const [cityL,city]=selectField('Ville à annoncer',CITIES.map(c=>[c,c]),post?.city||CITIES[0]);city.disabled=!!post;
  const [statusL,state]=selectField('Statut',choices(STATUSES),post?.status||'visited');
  const [audL,audience]=selectField('Visibilité',choices(AUDIENCES),post?.audience||'personal');
  const people=create('div','geo-recipient-list'),checks=[],message=statusNode(),summary=create('p','hint');
  for(const m of data.members){const [label,control]=field(memberName(m.id),'input',{type:'checkbox',checked:!!post?.recipients.includes(m.id)});people.append(label);checks.push([m.id,control]);control.onchange=update;}
  function update(){people.hidden=audience.value!=='selected';summary.textContent=city.value+' · '+STATUSES[state.value]+' · '+AUDIENCES[audience.value]+(audience.value==='selected'?' · '+checks.filter(([,c])=>c.checked).length+' membre(s)':'');}
  audience.onchange=city.onchange=state.onchange=update;update();
  const submit=button('Confirmer et enregistrer',async()=>{
   if(!live()||busy)return;
   try{
    const v=normalizePost({city:city.value,status:state.value,audience:audience.value,recipients:audience.value==='selected'?checks.filter(([,c])=>c.checked).map(([id])=>id):[]});
    const owner=post?.owner||uid;const previous=data.posts.find(p=>p.owner===owner&&p.city===v.city);
    if(!post&&previous){message.textContent='Une annonce existe déjà : utilise Modifier.';return;}
    if(!confirm('Confirmer : '+summary.textContent+' ? '+(v.audience==='public'?'Cette annonce est accessible sans compte lorsque le partage est actif.':'')))return;
    await write(()=>Auth.rpc('loulous_geo_save',{p_owner:owner,p_city:v.city,p_status:v.status,p_audience:v.audience,p_recipients:v.recipients,p_revision:post?.revision||0}),'Annonce enregistrée.');
   }catch(e){message.textContent=geoError(e);}
  });
  const form=create('section','geo-control-card');form.append(create('h3','',post?'Modifier une annonce':'Préparer une annonce'),cityL,statusL,audL,people,summary,submit,button('Annuler',()=>formHost.replaceChildren(),'btn outline'),message);formHost.replaceChildren(form);
  form.scrollIntoView?.({block:'start'});
 }
 void load();
}
