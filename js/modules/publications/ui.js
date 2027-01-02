import {vlogPlayer} from '../journal/vlog-player.js?v=0.9.10';
import {vlogsForDay} from '../journal/vlog-cover.js?v=0.9.10';
import {gallery} from '../journal/photo-post.js?v=0.9.10';
import {defaultDay,localDay,dayOptions,placeGroups} from './visitor-days.js?v=0.9.10';
import {Auth} from '../../services/auth.js?v=0.9.10';
import {profile} from '../../core/session.js?v=0.9.10';
import {create} from '../../utils/dom.js?v=0.9.10';
import {button,field,selectField} from '../../components/account-ui.js?v=0.9.10';
import {AUDIENCES,METRICS,FIELDS,selectedContent,formatMetric,normalizeProjection} from './model.js?v=0.9.10';
import {MOODS} from '../reports/model.js?v=0.9.10';
const error=e=>e?.code==='STATS_CONFLICT'?'Une version plus récente existe. Actualise avant de recommencer.':e?.status===403||e?.status===401?'Accès refusé.':'Partage indisponible. Vérifie la migration v0.7.7, les droits et la connexion.';
let epoch=0,timer=null,dayPlayers=[];
export function disposePublications(){epoch++;dayPlayers.forEach(p=>p.dispose());dayPlayers=[];if(timer!==null){globalThis.clearInterval?.(timer);timer=null}}
export function drawContent(host,content){host.append(create('h3','',String(content.title||'')));for(const [k,v] of Object.entries(content)){if(k==='title'||!Object.hasOwn(FIELDS,k))continue;host.append(create('h4','',FIELDS[k]),create('p','publication-text',String(k==='mood'?(MOODS[v]||v):v)+(k==='rating'?'/5':k.startsWith('temp_')?' °C':'')))}}
export function drawProjection(host,raw,{reports=true,metrics=true}={}){
 const data=normalizeProjection(raw);host.replaceChildren();
 if(data.paused){host.append(create('p','hint','Le partage des bilans et statistiques est en pause.'));return}
 if(metrics){const grid=create('div','statistics-grid');for(const [k,v] of Object.entries(data.metrics)){const c=create('div','statistics-metric');c.append(create('h3','',METRICS[k]),create('strong','',formatMetric(k,v)),create('p','hint','Total des relevés communs validés · couverture potentiellement partielle'));grid.append(c)}if(grid.children.length)host.append(grid);else host.append(create('p','hint','Aucun indicateur publié pour cette audience.'))}
 if(reports){for(const r of data.reports){const card=create('article','account-panel publication-card');card.append(create('p','hint',r.day));drawContent(card,r.content);host.append(card)}if(!data.reports.length)host.append(create('p','hint','Aucun bilan publié pour cette audience.'))}
}
export function initPublicPublications(){
 const host=document.getElementById('public-publications');if(!host)return;let run=0;
 const render=async()=>{const stamp=++run;host.replaceChildren();try{const p=await Auth.publicPublications();if(stamp===run)drawProjection(host,p)}catch{if(stamp===run)host.append(create('p','hint','Partages momentanément indisponibles.'))}};
 void render();setInterval(()=>{if(!document.hidden)void render()},30000);
 window.addEventListener('online',render);window.addEventListener('offline',()=>{run++;host.replaceChildren(create('p','hint','Partages indisponibles hors connexion.'))});
}
function lifecycle(root){const run=++epoch,uid=profile?.id;return ()=>root.isConnected&&run===epoch&&profile?.active&&profile.id===uid}
export function renderPublished(box,mode='all'){
 const root=create('section','account-panel publications-root');root.append(create('h2','',mode==='metrics'?'Indicateurs partagés':'Bilans publiés'));box.append(root);
 const live=lifecycle(root),host=create('div');root.append(host);
 let seq=0;const reload=async()=>{const s=++seq;host.replaceChildren();try{const p=await Auth.rpc('loulous_publications_visible');if(live()&&s===seq)drawProjection(host,p,{reports:mode!=='metrics',metrics:mode!=='reports'})}catch(e){if(live()&&s===seq)host.append(create('p','hint',error(e)))}};root.append(button('Actualiser les partages',reload,'btn outline'));void reload();timer=setInterval(()=>{if(live())void reload()},30000)
}
export function renderVisitorDays(box,context={},openModule=()=>{}){
 const root=create('section','publications-root'),host=create('div'),day=create('input');
 day.type='date';day.setAttribute('aria-label','Journée du carnet');
 const previous=button('← Jour précédent',()=>move(-1),'btn outline'),next=button('Jour suivant →',()=>move(1),'btn outline');
 const controls=create('div','visitor-day-nav'),status=create('p','hint');
 controls.append(previous,day,next,button('Aujourd’hui',()=>{selected=defaultDay(days,localDay());draw()},'btn outline'));
 root.append(create('h2','','Carnet de bord'),controls,status,host);box.append(root);
 let days=dayOptions([]),data=null,photos=[],vlogs=[],wanted=context.date||localDay(),selected=defaultDay(days,wanted),seq=0;
 const live=lifecycle(root);
 function move(step){selected=days[Math.max(0,Math.min(days.length-1,days.indexOf(selected)+step))];draw()}
 day.onchange=()=>{selected=defaultDay(days,day.value);draw()};
 function draw(){
  day.value=selected;day.min=days[0];day.max=days.at(-1);
  previous.disabled=selected===days[0];next.disabled=selected===days.at(-1);
  dayPlayers.forEach(p=>p.dispose());dayPlayers=[];host.replaceChildren();
  if(!data)return;
  if(data.paused){host.append(create('p','hint','Le partage des bilans est en pause.'));}
  const reports=data.reports.filter(r=>r.day===selected);
  if(!reports.length)host.append(create('p','hint','Aucun bilan autorisé pour cette journée.'));
  for(const r of reports){const card=create('article','account-panel publication-card');drawContent(card,r.content);host.append(card)}
  if(Object.keys(data.metrics).length){
   const metrics=create('details','account-panel');metrics.append(create('summary','','Chiffres du voyage'));
   for(const [k,v] of Object.entries(data.metrics))metrics.append(create('p','',METRICS[k]+' · '+formatMetric(k,v)));
   host.append(metrics);
  }
  const dailyVlogs=vlogsForDay(vlogs,selected);host.append(create('h3','','Les vlogs de cette journée'));if(!dailyVlogs.length)host.append(create('p','hint','Aucun vlog publié pour cette date.'));
  for(const e of dailyVlogs){const entry=create('article','account-panel vlog-card');entry.append(create('h4','',e.title),create('p','hint',e.author+' · '+Math.ceil(e.duration_ms/60_000)+' min'));host.append(entry);dayPlayers.push(vlogPlayer(entry,e,live));entry.append(button('Ouvrir les commentaires du vlog',()=>openModule('home',true,{vlogs:true,episode:e.id}),'btn outline'))}
  const groups=placeGroups(photos,selected);
  host.append(create('h3','','Lieux et photos publiés'),create('p','hint','Photos regroupées selon le lieu indiqué et la date de publication (UTC).'));
  if(!groups.length)host.append(create('p','hint','Aucune photo publiée pour cette date.'));
  for(const g of groups){
   const section=create('details','account-panel'),heading=create('summary','',g.place+' · '+g.photos.length+' photo(s)');
   const content=create('div');
   section.append(heading,button('Voir sur la carte',()=>openModule('map',true,{place:g.place,post:g.photos[0].post,date:selected}),'btn outline'),content);
   let opened=false;section.ontoggle=()=>{if(section.open&&!opened){opened=true;for(const f of g.photos)gallery(content,[f],f.post)}};
   host.append(section);if(context.place===g.place)section.open=true;
  }
 }
 async function reload(){
  const stamp=++seq;status.textContent='Chargement…';data=null;draw();
  try{const [raw,shared,vlogData]=await Promise.all([Auth.rpc('loulous_publications_visible'),Auth.rpc('loulous_map_gallery',{p_private:false}).catch(()=>null),Auth.rpc('loulous_vlogs_v2',{p_action:'list',p_data:{visitor:true}}).catch(()=>null)]);if(!live()||stamp!==seq)return;
   data=normalizeProjection(raw);photos=shared?.shared||[];vlogs=vlogData?.episodes||[];days=dayOptions([...data.reports,...photos.map(p=>({day:p.date})),...vlogs.map(v=>({day:v.filmed_on}))]);selected=defaultDay(days,wanted||selected);wanted=null;status.textContent=shared?'':'Photos du carnet indisponibles.';draw();
  }catch{if(live()&&stamp===seq)status.textContent='Carnet indisponible.'}
 }
 root.append(button('Actualiser',reload,'btn outline'));void reload();timer=setInterval(()=>{if(live()&&!document.hidden&&!root.querySelector('dialog[open],details[open]')&&![...root.querySelectorAll('video')].some(v=>!v.paused&&!v.ended))void reload()},30000);
}
export function renderPublicationEditor(box){
 const root=create('section','account-panel publications-root');box.append(root);root.append(create('h2','','Publier mes bilans'),create('p','hint','Seuls les champs explicitement cochés du bilan personnel validé seront visibles. Vérifie chaque texte : aucune adresse privée, donnée financière, localisation précise, réservation ou information personnelle. La modification du bilan retire automatiquement sa version publiée.'));
 const live=lifecycle(root),status=create('p','form-message'),body=create('div');root.append(status,body);let busy=false;
 async function load(){if(busy)return;busy=true;body.replaceChildren();status.textContent='Chargement…';try{const [state,reports]=await Promise.all([Auth.rpc('loulous_publications_editor'),Auth.rpc('loulous_reports_read')]);if(!live())return;status.textContent=state.policy.paused?'Partage suspendu par le super-administrateur.':'';
 const valid=reports.filter(r=>r.validated&&!r.deleted);const entries=[...new Set([...valid.map(r=>r.day),...state.posts.filter(p=>p.audience!=='private').map(p=>p.day)])].sort();
 if(!entries.length){body.append(create('p','hint','Valide un bilan dans Statistiques > Bilans journaliers et records.'));return}
 const [ld,cd]=selectField('Bilan à publier',entries.map(d=>[d,d]),entries[0]);const form=create('div');body.append(ld,form);
 function draw(){form.replaceChildren();const r=valid.find(x=>x.day===cd.value),old=state.posts.find(x=>x.day===cd.value);
 form.append(create('p','hint',old&&old.audience!=='private'?'Dernière publication : '+AUDIENCES[old.audience]+(r?.revision!==old.source_revision?' · version périmée, non visible':''):'Pas de publication active.'));
 if(old&&old.audience!=='private')form.append(button('Retirer ma publication',()=>save('private',[],[],old.source_revision),'btn outline'));
 if(!r||state.policy.paused||!state.policy.audiences.length)return;
 const [la,ca]=selectField('Audience de publication',[['private','Choisir une audience'],...state.policy.audiences.map(a=>[a,AUDIENCES[a]])],'private');form.append(la);
 const checks={},recipients={},grid=create('div','publication-checks'),people=create('div','publication-checks');
 for(const [k,label] of Object.entries(FIELDS))if(Object.hasOwn(r.payload,k)){const [l,c]=field(label,'input',{type:'checkbox',checked:k==='title',disabled:k==='title'});checks[k]=c;grid.append(l)}
 for(const m of state.members){const [l,c]=field(m.name||'Membre','input',{type:'checkbox',checked:false});recipients[m.id]=c;people.append(l)}people.hidden=true;
 const preview=create('div','account-panel');const picked=()=>Object.keys(checks).filter(k=>checks[k].checked);const target=()=>ca.value==='selected'?Object.keys(recipients).filter(k=>recipients[k].checked):[];
 const redraw=()=>{people.hidden=ca.value!=='selected';preview.replaceChildren(create('h4','','Aperçu exact des champs partagés'));drawContent(preview,selectedContent(r.payload,picked()))};ca.onchange=redraw;Object.values(checks).forEach(c=>c.onchange=redraw);
 form.append(grid,people,preview,button('Confirmer la publication',()=>{if(ca.value==='private'||ca.value==='selected'&&!target().length){status.textContent='Choisis une audience et, si nécessaire, ses destinataires.';return}save(ca.value,picked(),target(),r.revision)},'btn'));redraw();
 async function save(a,fields,recipients,rev){if(busy||!live()||!confirm(a==='private'?'Retirer cette publication ?':'Publier uniquement les champs de l’aperçu à cette audience ? Vérifie les informations sensibles.'))return;busy=true;try{await Auth.rpc('loulous_publications_write',{p_day:cd.value,p_source_revision:rev,p_audience:a,p_fields:fields,p_recipients:recipients,p_revision:old?.revision||0});if(live()){busy=false;await load();status.textContent=a==='private'?'Publication retirée.':'Publication enregistrée.'}}catch(e){if(live())status.textContent=error(e)}finally{busy=false}}
 }cd.onchange=draw;draw();
 }catch(e){if(live())status.textContent=error(e)}finally{busy=false}}
 root.append(button('Actualiser mes bilans',load,'btn outline'));void load();
}
export function renderPublicationAdmin(box){
 const root=create('section','account-panel publications-root');box.append(root);root.append(create('h2','','Confidentialité des publications'),create('p','hint','Par défaut, rien ne paraît. Le super-administrateur décide des audiences autorisées et des indicateurs globaux. Aucun export de données personnelles, dépenses, GPS ou hébergement.'));
 const live=lifecycle(root),status=create('p','form-message'),body=create('div');root.append(status,body);let busy=false;
 async function load(){if(busy)return;busy=true;body.replaceChildren();status.textContent='Chargement…';try{const s=await Auth.rpc('loulous_publications_manage');if(!live())return;status.textContent='';const p=s.policy;
 const [lPause,cPause]=field('Suspendre tous les partages statistiques et bilans','input',{type:'checkbox',checked:p.paused});body.append(lPause);
 body.append(create('h3','','Audiences autorisées pour les bilans'));const inputs={},grid=create('div','publication-checks');
 for(const a of ['public','members','travelers','selected']){const [l,c]=field(AUDIENCES[a],'input',{type:'checkbox',checked:p.audiences.includes(a)});inputs[a]=c;grid.append(l)}body.append(grid,create('p','hint','Désactiver une audience retire définitivement ses publications existantes. La pause générale est réversible.'));
 const metrics={};body.append(create('h3','','Indicateurs généraux à publier'));
 for(const [k,label] of Object.entries(METRICS)){const [l,c]=selectField(label,[['private','Non publié'],...['public','members','travelers'].map(a=>[a,AUDIENCES[a]])],p.metrics[k]||'private');metrics[k]=c;body.append(l)}
 body.append(button('Enregistrer la politique de partage',()=>write('loulous_publications_policy',{p_paused:cPause.checked,p_audiences:Object.keys(inputs).filter(a=>inputs[a].checked),p_metrics:Object.fromEntries(Object.entries(metrics).filter(([,c])=>c.value!=='private').map(([k,c])=>[k,c.value])),p_revision:p.revision},'Appliquer cette politique ? Les chiffres sélectionnés seront automatiquement actualisés.')));
 body.append(create('h3','','Prévisualiser une audience'));const [lm,cm]=selectField('Vue',[['public','Public'],['visitor','Visiteur générique'],['traveler','Voyageur générique'],['member','Un membre précis']],'public'),[lu,cu]=selectField('Membre à simuler',s.members.map(m=>[m.id,(m.name||'Membre')+' · '+m.role]),s.members[0]?.id||''),out=create('div','account-panel');lu.hidden=true;cm.onchange=()=>{lu.hidden=cm.value!=='member';out.replaceChildren()};cu.onchange=()=>out.replaceChildren();body.append(lm,lu,button('Afficher la prévisualisation',async()=>{out.replaceChildren();const mode=cm.value,member=cu.value;try{const data=await Auth.rpc('loulous_publications_preview',{p_mode:mode,p_member:mode==='member'?member:null});if(live()&&mode===cm.value&&member===cu.value)drawProjection(out,data)}catch(e){if(live())status.textContent=error(e)}},'btn outline'),out);
 body.append(create('h3','','Publications enregistrées'));for(const post of s.posts){const d=create('div','account-panel');d.append(create('p','',post.day+' · '+post.name+' · '+AUDIENCES[post.audience]),button('Retirer cette publication',()=>write('loulous_publications_retract',{p_member:post.member,p_day:post.day,p_revision:post.revision},'Retirer la publication sans modifier le bilan privé ?'),'btn outline'));body.append(d)}if(!s.posts.length)body.append(create('p','hint','Aucune publication.'));
 const audit=create('details','account-panel');audit.append(create('summary','','Historique des 50 dernières modifications'));for(const a of s.audit)audit.append(create('p','',new Date(a.at).toLocaleString('fr-FR')+' · '+({policy:'Politique de partage',report:'Publication / retrait propriétaire',retract:'Retrait administrateur'}[a.action]||a.action)+(a.day?' · '+a.day:'')));body.append(audit);
 }catch(e){if(live())status.textContent=error(e)}finally{busy=false}}
 async function write(fn,args,msg){if(busy||!live()||!confirm(msg))return;busy=true;try{await Auth.rpc(fn,args);if(live()){busy=false;await load();status.textContent='Modification enregistrée.'}}catch(e){if(live())status.textContent=error(e)}finally{busy=false}}
 root.append(button('Actualiser la configuration',load,'btn outline'));void load();
}
