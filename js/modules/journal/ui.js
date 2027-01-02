import {vlogPlayer} from './vlog-player.js?v=0.9.10';
import {byline,mosaic,split} from './timeline.js?v=0.9.10';
import {storyCard} from './stories.js?v=0.9.10';
import {composer,gallery} from './photo-post.js?v=0.9.10';
let moment=null;
import {discussion} from './social.js?v=0.9.10';
import {Auth} from '../../services/auth.js?v=0.9.10';
import {profile} from '../../core/session.js?v=0.9.10';
import {create} from '../../utils/dom.js?v=0.9.10';
import {button,field,selectField,statusNode} from '../../components/account-ui.js?v=0.9.10';
import {TYPES,AUDIENCES,emptyContent,validateContent,normalizeFeed,filterFeed,postStatus} from './model.js?v=0.9.10';

import {createBlockEditor,renderBlocks} from './block-ui.js?v=0.9.10';

let editorPending=()=>false,unloadHandler=null;
export function mayLeaveJournal(){return !editorPending()||confirm('Des modifications du journal ne sont pas encore confirmées par le serveur. Quitter quand même ?')}
const msg=e=>e?.code==='JOURNAL_CONFLICT'?'Une version plus récente existe. Copie tes modifications avant d’actualiser.':e?.code==='JOURNAL_INVALID'||e?.message==='JOURNAL_INVALID'?'Vérifie le titre, le contenu et l’audience.':e?.status===401||e?.status===403?'Accès refusé par le serveur.':'Journal indisponible. Vérifie la connexion et la migration v0.9.10.';
let generation=0;const timers=[],postPlayers=new Set();
function disposePlayers(host=null){for(const x of postPlayers)if(!host||x.host===host){x.player.dispose();postPlayers.delete(x)}}
function postVideo(card,p,host,own=false){
 if(!p.videos?.length)return;
 const player=vlogPlayer(card,{id:p.id,title:p.title,clips:p.videos},()=>card.isConnected,{action:own?'read_av':'read_post_video',compact:true});
 postPlayers.add({host,player});
}

export function disposeJournal(){disposePlayers();moment?.release();moment=null;generation++;editorPending=()=>false;if(unloadHandler){window.removeEventListener('beforeunload',unloadHandler);unloadHandler=null;}for(const timer of timers)globalThis.clearInterval?.(timer);timers.length=0}
const guard=root=>{const stamp=generation,uid=profile?.id;return ()=>root.isConnected&&stamp===generation&&profile?.active&&profile.id===uid};
const actions=(...buttons)=>{const a=create('div','journal-actions');a.append(...buttons);return a};
function article(card,p,meta='',ownerHost=null){
 card.append(create('p','journal-meta',TYPES[p.type]+(meta?' · '+meta:'')),create('h3','',p.title));
 if(p.photos)gallery(card,p.photos,p.id);
 if(ownerHost)postVideo(card,p,ownerHost,true);
 if(p.city)card.append(create('p','journal-meta',p.city));
 if(p.summary)card.append(create('p','journal-summary',p.summary));
 if(p.blocks){try{renderBlocks(card,p.blocks)}catch{card.append(create('p','journal-body',p.body||''))}}else if(p.body)card.append(create('p','journal-body',p.body));
}
function list(host,posts,social=false,compact=false,navigate=null){
 disposePlayers(host);host.replaceChildren();
 const {stories,regular}=split(posts,compact);
 if(stories.length){
  const rail=create('section','feed-stories');rail.setAttribute('aria-label','Stories photo');
  host.append(rail);
  for(const p of stories){const tile=create('article','feed-story');rail.append(tile);storyCard(tile,p)}
 }
 if(!regular.length&&!stories.length)host.append(create('p','hint','Aucune publication à afficher.'));
 for(const p of regular){
  const card=create('article','journal-card feed-post');host.append(card);
  card.append(byline(p,TYPES[p.type]));
  if(!p.photos&&!p.videos)article(card,{...p,city:''});
  else{
   if(p.summary)card.append(create('p','journal-summary',p.summary));
   if(p.body)card.append(create('p','journal-body',p.body));
   if(p.photos)mosaic(card,p);
   postVideo(card,p,host);
  }
  if(navigate)card.append(actions(button('Carnet du jour',()=>navigate('journal',true,{date:p.date,place:p.city}),'btn outline'),...(p.photos?.length?[button('Voir sur la carte',()=>navigate('map',true,{post:p.id,place:p.city,date:p.date}),'btn outline')]:[])));
  if(social)discussion(card,p.id);
 }
}
function feed(host,fetchPosts,live,{compact=false,publicFeed=false,navigate=null}={}){
 const root=create('section','journal-feed');host.append(root);
 root.append(create('h2','',compact?'Dernières nouvelles':'Journal de bord'));
 if(!publicFeed&&!compact)discussion(root,null);
 const status=statusNode(),results=create('div','journal-list');let items=[],seq=0;
 const [lq,q]=field('Rechercher une publication','input',{type:'search',placeholder:'Titre, ville, auteur…'});
 const [lt,t]=selectField('Type de publication',[['','Tous les types'],...Object.entries(TYPES)],'');
 if(!compact){const filters=create('div','journal-filters');filters.append(lq,lt);root.append(filters)}
 const draw=()=>list(results,filterFeed(items.filter(p=>!p.until||p.until>Date.now()),q.value||'',t.value||''),!publicFeed&&!compact,compact,navigate);
 q.oninput=draw;t.onchange=draw;
 const reload=async()=>{const stamp=++seq;status.textContent='Chargement…';
  // Revalider les droits avant de redessiner le contenu.
  items=[];disposePlayers(results);results.replaceChildren();
  try{const data=normalizeFeed(await fetchPosts());if(live()&&stamp===seq){items=data;status.textContent=items.length===100?'100 publications les plus récentes.':'';draw()}}
  catch(e){if(live()&&stamp===seq)status.textContent=msg(e)}
 };
 root.append(button('Actualiser le journal',reload,'btn outline'),status,results);
 void reload();
 const timer=setInterval(()=>{if(live()&&!document.hidden&&![...postPlayers].some(x=>x.host===results&&x.player.playing())&&!results.querySelector?.('.social[open],dialog[open],.reaction-open,.editing-comment'))void reload()},30000);
 if(!publicFeed)timers.push(timer);
 if(publicFeed){window.addEventListener('online',reload);window.addEventListener('offline',()=>{seq++;items=[];disposePlayers(results);results.replaceChildren();status.textContent='Journal indisponible hors connexion.'})}
}
export function initPublicJournal(){const host=document.getElementById('public-journal');if(host)feed(host,()=>Auth.publicJournal(),()=>host.isConnected,{compact:true,publicFeed:true})}
export function renderJournalFeed(box,compact=false,navigate=null){const root=create('div');box.append(root);feed(root,()=>Auth.rpc('loulous_journal_visible'),guard(root),{compact,navigate})}

export function renderJournalEditor(box){
 const root=create('section','account-panel journal-root');box.append(root);const quick=create('div');root.append(quick,create('h2','','Mes publications'),create('p','hint','Pour un récit plus long, choisis « Rédiger un article ».'));
 const live=guard(root),status=statusNode(),formArea=create('div'),listArea=create('div');root.append(status);let state=null,busy=false,dirty=false,activeEditor=null;editorPending=()=>dirty||moment?.dirty();
 async function load(){
  if(busy||!live())return;busy=true;status.textContent='Chargement…';
  try{const s=await Auth.rpc('loulous_journal_editor');if(!live())return;
   if(!Array.isArray(s?.posts)||!Array.isArray(s?.members)||!Array.isArray(s?.policy?.audiences))throw new Error('JOURNAL_INVALID');
   state=s;if(s.enabled&&s.allowed&&!moment)moment=composer(quick,state,live,load,profile.id);renderList();status.textContent=!s.enabled?'Journal désactivé.':!s.allowed?'Rédaction et publication suspendues pour ton compte.':s.policy.paused?'Diffusion suspendue. Tu peux enregistrer des brouillons.':'';return true;
  }catch(e){if(live())status.textContent=msg(e);return false}finally{busy=false}
 }
 function edit(post=null,historyContent=null){
  if(!state?.enabled||!state?.allowed||busy||!live())return;
  if(dirty&&!confirm('Abandonner la saisie non enregistrée ?'))return;
  if(post&&post.audience!=='private'&&!confirm('Modifier cet article le retirera de la diffusion lors du premier enregistrement. Continuer ?'))return;
  if(activeEditor)activeEditor.closed=true;
  dirty=!!historyContent;formArea.replaceChildren();const original=historyContent||post?.content||emptyContent();
  const panel=create('div','journal-editor');panel.append(create('h3','',post?'Modifier le brouillon':'Nouvelle publication'));
  const [ly,y]=selectField('Type',Object.entries(TYPES),original.type);
  const [lh,h]=field('Titre','input',{value:original.title,maxLength:120,required:true});
  const [lc,c]=field('Ville (facultatif, sans adresse)','input',{value:original.city,maxLength:80});
  const [ls,s]=field('Résumé','textarea',{value:original.summary,maxLength:500,rows:3});
  const form=create('form','journal-form');form.append(ly,lh,lc,ls);
  const [la,auto]=field('Sauvegarde automatique après 10 secondes sans modification','input',{type:'checkbox',checked:true});form.append(la);
  const note=statusNode();form.append(note);
  let change=historyContent?1:0,saved=0,lastChange=Date.now(),revision=post?.revision||0,blocked=false;
  const id=post?.id||crypto.randomUUID(),session={closed:false};activeEditor=session;
  const alive=()=>live()&&!session.closed&&activeEditor===session;
  const mark=()=>{dirty=true;change++;lastChange=Date.now();note.textContent='Modifications non enregistrées.'};
  const meta=()=>({type:y.value,title:h.value,city:c.value,summary:s.value});
  const replaceMeta=v=>{if(v.type!==undefined)y.value=v.type;if(v.title!==undefined)h.value=v.title;if(v.city!==undefined)c.value=v.city;if(v.summary!==undefined)s.value=v.summary};
  const blocks=createBlockEditor(original,mark,meta,replaceMeta,t=>note.textContent=t);
  for(const ctl of [y,h,c,s]){ctl.oninput=ctl.onchange=()=>{mark();blocks.refresh()}}
  form.append(blocks.root);
  const close=()=>{session.closed=true;activeEditor=null;dirty=false;formArea.replaceChildren();globalThis.clearInterval?.(timer)};
  async function save(manual=false){
   if(!alive()||busy||blocked)return;
   if(!manual&&(!dirty||change===saved||!auto.checked||Date.now()-lastChange<10000||globalThis.navigator?.onLine===false))return;
   let content;try{content=blocks.read()}catch{if(manual)note.textContent='Complète le titre et vérifie les blocs.';return}
   const version=change;busy=true;note.textContent='Enregistrement en cours…';
   try{
    const next=await Auth.rpc('loulous_journal_write',{p_id:id,p_revision:revision,p_action:'save',p_content:content,p_audience:null,p_recipients:[]});
    if(!alive())return;
    if(!Number.isInteger(next)||next!==revision+1)throw new Error('JOURNAL_INVALID');
    revision=next;saved=version;dirty=change!==saved;
    note.textContent=dirty?'Brouillon enregistré ; nouvelles modifications en attente.':'Brouillon privé enregistré · révision '+revision;
    busy=false;await load();
    if(manual&&alive()&&!dirty)close();
   }catch(e){if(alive()){note.textContent=msg(e)+' Le texte reste dans cet éditeur ; prépare une copie JSON si nécessaire.';lastChange=Date.now();if(e?.code==='JOURNAL_CONFLICT'||e?.status===409||e?.status===401||e?.status===403)blocked=true}}
   finally{busy=false}
  }
  const timer=setInterval(()=>{if(alive())void save(false)},1000);timers.push(timer);
  const submit=create('button','btn','Enregistrer comme brouillon');submit.type='submit';form.append(actions(submit,button('Annuler la saisie',()=>{if(!busy&&(!dirty||confirm('Abandonner cette saisie ?'))){close()}},'btn outline')));
  form.onsubmit=async e=>{e.preventDefault();await save(true)};
  panel.append(form);formArea.append(panel);
 }
  async function write(id,revision,action,{content=null,audience=null,recipients=[]}={}){
  if(busy||!live())return false;if(activeEditor){status.textContent='Ferme ou enregistre l’éditeur avant cette action.';return false}busy=true;status.textContent='Enregistrement…';
  try{await Auth.rpc('loulous_journal_write',{p_id:id,p_revision:revision,p_action:action,p_content:content,p_audience:audience,p_recipients:recipients});if(!live())return false;busy=false;const reloaded=await load();if(live())status.textContent=reloaded?'Modification enregistrée.':'Enregistrement confirmé ; actualisation indisponible.';return true}
  catch(e){if(live())status.textContent=msg(e);return false}finally{busy=false}
 }
 function publication(post,host){
  const area=create('div','journal-share');host.append(area);
  area.append(create('p','hint','Aperçu de la version enregistrée, seule version qui peut être publiée. Ton prénom, la ville et la date de publication (UTC) seront visibles. Vérifie que le texte ne contient pas d’adresse, de GPS ou d’information privée.'));
  const [la,a]=selectField('Audience du journal',[['','Choisir…'],...state.policy.audiences.filter(k=>!(post.content.photos||post.content.videos)||k!=='public').map(k=>[k,AUDIENCES[k]])],'');
  const people=create('div','journal-people'),checks={};people.hidden=true;
  for(const m of state.members){const [l,x]=field(m.name||'Membre','input',{type:'checkbox'});checks[m.id]=x;people.append(l)}a.onchange=()=>people.hidden=a.value!=='selected';
  area.append(la,people,button('Publier la version enregistrée',async()=>{
   const recipients=a.value==='selected'?Object.keys(checks).filter(k=>checks[k].checked):[];
   if(!a.value||a.value==='selected'&&!recipients.length){status.textContent='Choisis une audience et ses destinataires.';return}
   if(!confirm('Publier ce contenu, ses éventuels médias et ton prénom pour « '+AUDIENCES[a.value]+' » ? Vérifie les informations sensibles.'))return;
   await write(post.id,post.revision,'publish',{audience:a.value,recipients});
  }));
 }
 function renderList(){
  disposePlayers(listArea);listArea.replaceChildren();
  const active=state.enabled&&state.allowed;
  listArea.append(create('h3','','Brouillons, publications et archives'));
  if(!state.posts.length)listArea.append(create('p','hint','Aucun contenu enregistré.'));
  const archive=create('details','story-archive');
  const expired=p=>!p.deleted&&p.content.type==='story'&&p.published_at&&Date.parse(p.published_at)+86400000<=Date.now();
  const total=state.posts.filter(expired).length;
  if(total){archive.append(create('summary','','Mes stories archivées · '+total));listArea.append(archive)}
  for(const p of state.posts){
   const card=create('article','journal-card');card.append(create('p','journal-meta',postStatus(p)+' · Révision '+p.revision));article(card,p.content,'',listArea);
   const opts=[];
   if(!p.deleted){
    if(active&&(p.content.photos||p.content.videos))opts.push(button('Modifier les médias',()=>moment.edit(p),'btn outline'));
    if(active&&!p.content.photos&&!p.content.videos)opts.push(button('Modifier',()=>edit(p),'btn outline'));
    if(active&&!p.content.photos&&!p.content.videos)opts.push(button('Historique privé',async()=>{if(busy||!live())return;try{const versions=await Auth.rpc('loulous_journal_history',{p_id:p.id});if(!live()||!Array.isArray(versions))return;share.replaceChildren(create('h4','','Versions précédentes (50 dernières)'));for(const v of versions){const row=create('div','journal-card');row.append(create('p','journal-meta','Révision '+v.revision));article(row,v.content);row.append(button('Restaurer cette version dans l’éditeur',()=>v.content.photos||v.content.videos?moment.edit({...p,content:v.content}):edit(p,v.content),'btn outline'));share.append(row)}if(!versions.length)share.append(create('p','hint','Aucune version enregistrée depuis v0.8.25.'))}catch(e){status.textContent=msg(e)}},'btn outline'));
    if(p.audience!=='private')opts.push(button('Retirer du journal',()=>{if(confirm('Retirer cette publication ?'))return write(p.id,p.revision,'retract')},'btn outline'));
    opts.push(button('Mettre à la corbeille',()=>{if(confirm('Retirer et placer ce texte dans la corbeille ?'))return write(p.id,p.revision,'trash')},'btn outline'));
    if(active&&!state.policy.paused&&state.policy.audiences.length)opts.push(button('Choisir la diffusion',()=>{share.replaceChildren();publication(p,share)},'btn outline'));
   }else if(active)opts.push(button('Restaurer en brouillon',()=>write(p.id,p.revision,'restore'),'btn outline'));
   const share=create('div');card.append(actions(...opts),share);(expired(p)?archive:listArea).append(card);
  }
  newButton.disabled=!active;
 }
 const newButton=button('Rédiger un article',()=>edit());newButton.disabled=true;
 root.append(actions(newButton,button('Actualiser mes publications',()=>load(),'btn outline')),formArea,listArea);
 unloadHandler=e=>{if(live()&&editorPending()){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',unloadHandler);
 void load();
}
export function renderJournalAdmin(box){
 const root=create('section','account-panel journal-root');box.append(root);root.append(create('h2','','Administration du journal'),create('p','hint','Les brouillons restent personnels, même dans cette vue. La pause générale est réversible. Retirer une audience ou bloquer un auteur retire ses publications concernées.'));
 const live=guard(root),status=statusNode(),content=create('div');root.append(button('Actualiser le journal administrateur',()=>load(),'btn outline'),status,content);let busy=false;
 async function load(){if(busy||!live())return;busy=true;content.replaceChildren();status.textContent='Chargement…';
  try{const s=await Auth.rpc('loulous_journal_manage');if(!live())return;const p=s.policy;
   const [lp,pause]=field('Suspendre la diffusion du journal','input',{type:'checkbox',checked:p.paused});content.append(lp);
   const checks={};for(const k of ['public','members','travelers','selected']){const [l,x]=field(AUDIENCES[k],'input',{type:'checkbox',checked:p.audiences.includes(k)});checks[k]=x;content.append(l)}
   content.append(button('Enregistrer la politique du journal',()=>write('loulous_journal_policy',{p_paused:pause.checked,p_audiences:Object.keys(checks).filter(k=>checks[k].checked),p_revision:p.revision})));
   content.append(create('h3','','Autorisations individuelles'));
   for(const m of s.members){const row=create('div','journal-actions');row.append(create('span','',m.name||'Voyageur'),button(m.denied?'Réautoriser':'Suspendre rédaction et publication',()=>write('loulous_journal_deny',{p_member:m.id,p_denied:!m.denied,p_revision:p.revision}),'btn outline'));content.append(row)}
   content.append(create('h3','','Publications à modérer'));
   for(const post of s.posts){const row=create('div','journal-card');row.append(create('p','',post.title+' · '+post.author+' · '+AUDIENCES[post.audience]),button('Retirer cette publication du journal',()=>write('loulous_journal_retract',{p_id:post.id,p_revision:post.revision}),'btn outline'));content.append(row)}
   if(!s.posts.length)content.append(create('p','hint','Aucune publication à modérer.'));
   const audit=create('details');audit.append(create('summary','','50 dernières opérations'));for(const a of s.audit)audit.append(create('p','journal-meta',new Date(a.at).toLocaleString('fr-FR')+' · '+a.action));content.append(audit);status.textContent='';return true;
  }catch(e){if(live())status.textContent=msg(e);return false}finally{busy=false}}
 async function write(fn,args){if(busy||!live()||!confirm('Appliquer cette modification du journal ?'))return;busy=true;try{await Auth.rpc(fn,args);if(live()){busy=false;const reloaded=await load();if(live())status.textContent=reloaded?'Modification enregistrée.':'Enregistrement confirmé ; actualisation indisponible.'}}catch(e){if(live())status.textContent=msg(e)}finally{busy=false}}
 void load();
}
