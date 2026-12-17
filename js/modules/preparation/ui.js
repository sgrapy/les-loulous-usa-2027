import {settings} from '../../services/settings.js?v=0.6.12';
import {isDayMeta,isDayTask,isProgramEvent} from './daily.js?v=0.6.12';
import {renderDailyImport} from './daily-ui.js?v=0.6.12';
import {addPOIFields,appendPOIDetails} from './poi-ui.js?v=0.6.12';
import {VISIT_STATUSES,matchesPlace} from './poi.js?v=0.6.12';
import {create} from '../../utils/dom.js?v=0.6.12';
import {field,selectField,button,statusNode} from '../../components/account-ui.js?v=0.6.12';
import {profile} from '../../core/session.js?v=0.6.12';
import {loadPlan,savePlan,planError} from '../../services/plan.js?v=0.6.12';
import {DAYS,CATEGORIES,PRIORITIES,STATUSES,defaults,newId,dayItems,dateLabel,dateNow,duration,overlaps,normalizeRecord,normalizePlan,mergePlan} from './model.js?v=0.6.12';
import {readImport,downloadText,jsonTemplate} from './import.js?v=0.6.12';
import {renderOfflineSettings} from './offline-settings.js?v=0.6.12';

const labels={places:'Lieux',stages:'Étapes',events:'Activités'};
const views={day:'Journée',week:'Semaine',month:'Mois',list:'Liste chronologique',timeline:'Frise du voyage',summary:'Tableau des journées'};
const choices=o=>Object.entries(o);
const canTravel=()=>profile?.active&&['administrator','super_admin'].includes(profile.role);
function text(tag,value,cls=''){return create(tag,cls,value);}
function action(label,fn,primary=false){return button(label,fn,primary?'btn':'btn outline');}
function safeLink(url,label){
 try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)return null;
  const a=create('a','btn outline',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a;
 }catch{return null;}
}
function mapLink(p){
 const query=p.latitude!==null?p.latitude+','+p.longitude:[p.name,p.address,p.city,p.state,'USA'].filter(Boolean).join(', ');
 return safeLink('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(query),'Ouvrir dans Maps');
}
function minutes(n){return Math.floor(n/60)+' h '+String(n%60).padStart(2,'0');}
function prefs(){try{const v=localStorage.getItem('loulous.plan.view');return Object.hasOwn(views,v)?v:'day';}catch{return 'day';}}

export async function renderPreparation(box,initial='planning',context={}){
 if(!canTravel())return;
 const panel=create('section','prep-panel'),heading=create('div','module-heading');
 heading.append(text('h2','Préparation du voyage'),text('p','Juillet 2027 · Planning partagé entre les voyageurs.'));
 box.append(heading,panel);
 let snapshot=null,tab=initial,date=DAYS.includes(context.date)?context.date:DAYS.includes(dateNow())?dateNow():DAYS[0],view=DAYS.includes(context.date)?'day':prefs(),busy=false,activeEditor=false;
 let query='',category='',priority='',visitStatus='',favorite='';
 const status=statusNode(),content=create('div','prep-content'),editBox=create('div','prep-editor');
 const reloadButton=action('Actualiser',()=>reload(true));
 const head=create('div','prep-top');head.append(status,reloadButton);
 panel.append(head,content,editBox);
 const userId=profile?.id;
 const live=()=>panel.isConnected&&canTravel()&&profile?.id===userId;
 async function reload(ask=false){
  if(busy||!live())return;
  if(ask&&activeEditor&&!confirm('Abandonner la modification non enregistrée ?'))return;
  busy=true;reloadButton.disabled=true;status.textContent='Chargement…';
  try{const next=await loadPlan();if(!live())return;snapshot=next;activeEditor=false;draw();status.textContent='Synchronisé · révision '+snapshot.revision;}
  catch(e){if(live())status.textContent=planError(e);}
  finally{busy=false;reloadButton.disabled=false;}
 }
 async function commit(doc,feedback=status){
  if(busy||!live()||!snapshot)return false;
  busy=true;reloadButton.disabled=true;feedback.textContent='Enregistrement…';
  try{
   const next=await savePlan(doc,snapshot.revision);
   if(!live())return false;
   snapshot=next;activeEditor=false;draw();status.textContent='Enregistré · révision '+snapshot.revision;return true;
  }catch(e){if(live())feedback.textContent=planError(e);return false;}
  finally{busy=false;reloadButton.disabled=false;}
 }
 function mayNavigate(){return !busy&&(!activeEditor||confirm('Abandonner la modification non enregistrée ?'));}
 function switchTab(next){
  if(busy)return;
  if(activeEditor&&!confirm('Abandonner la modification non enregistrée ?'))return;
  tab=next;activeEditor=false;draw();
 }
 function draw(){
  if(!snapshot||!live())return;
  content.replaceChildren();editBox.replaceChildren();activeEditor=false;
  const tabs=create('div','prep-tabs');
  for(const [id,title] of [['planning','Planning'],['daily','Fiches journalières'],['stays','Hébergements'],['flights','Vols'],['stages','Étapes'],['places','Lieux'],['import','Import / export'],['offline','Hors connexion']]){
   const b=action(title,()=>switchTab(id),tab===id);b.setAttribute('aria-pressed',String(tab===id));tabs.append(b);
  }
  content.append(tabs);
  if(tab==='planning')drawPlanning();
  else if(tab==='daily')renderDailyImport(content,{date,snapshot:()=>snapshot,live:()=>live()&&tab==='daily',commit:async(doc,msg,first,revision)=>{if(!snapshot||snapshot.revision!==revision){msg.textContent='Le carnet a changé. Prévisualise à nouveau.';return false;}date=first;view='day';tab='planning';const ok=await commit(doc,msg);if(!ok)tab='daily';return ok;}});
  else if(tab==='stays'||tab==='flights')drawLogistics(tab);
  else if(tab==='places')drawPlaces();
  else if(tab==='stages')drawStages();
  else if(tab==='import')drawImport();
  else renderOfflineSettings(content,snapshot,{onSync:next=>{if(live()){snapshot=next;status.textContent="Synchronisé · révision "+next.revision;}}});
 }
 function edit(kind,record=null,overrides={}){
  if(busy)return;
  if(activeEditor&&!confirm('Abandonner la modification non enregistrée ?'))return;
  const r={...defaults(kind),...(kind==='places'&&!record?{category:'autre'}:{}),...overrides,...record,id:record?.id||newId()};
  editBox.replaceChildren();activeEditor=true;
  const form=create('form','prep-form'),grid=create('div','prep-fields'),values={};
  editBox.append(text('h3',(record?'Modifier':'Ajouter')+' · '+labels[kind]),form);
  function input(k,label,opts={},tag='input'){
   const [l,c]=field(label,tag,{value:r[k]??'',...opts});values[k]=c;grid.append(l);return c;
  }
  function select(k,label,options){const [l,c]=selectField(label,options,r[k]);values[k]=c;grid.append(l);return c;}
  if(kind==='places'){
   input('name','Nom du lieu',{required:true,maxLength:120});input('city','Ville',{maxLength:120});input('state','État / région',{maxLength:120});
   select('category','Catégorie',choices(CATEGORIES));select('priority','Priorité',choices(PRIORITIES));
   input('address','Adresse',{maxLength:250});input('latitude','Latitude (facultative)',{type:'number',step:'any',min:-90,max:90});
   input('longitude','Longitude (facultative)',{type:'number',step:'any',min:-180,max:180});
   input('url','Site officiel / lien HTTPS',{type:'url',maxLength:500});
   addPOIFields(input,select);
  }else if(kind==='stages'){
   input('name','Nom de l’étape',{required:true,maxLength:120});input('city','Ville',{maxLength:120});input('state','État / région',{maxLength:120});
   for(const [k,l] of [['start_date','Premier jour'],['end_date','Dernier jour']])input(k,l,{type:'date',required:true,min:DAYS[0],max:DAYS.at(-1)});
  }else{
   input('title','Titre de l’activité',{required:true,maxLength:120});input('date','Date',{type:'date',required:true,min:DAYS[0],max:DAYS.at(-1),disabled:record&&(isDayMeta(record)||isDayTask(record))});
   input('start','Début (heure locale)',{type:'time'});input('end','Fin (heure locale)',{type:'time'});
   select('category','Catégorie',choices(CATEGORIES));select('status','Statut',choices(STATUSES));
   select('place_id','Lieu associé',[['','Aucun'],...snapshot.document.places.map(p=>[p.id,p.name+' · '+p.city])]);
   select('stage_id','Étape associée',[['','Aucune'],...snapshot.document.stages.map(s=>[s.id,s.name])]);
  }
  input('notes','Notes',{maxLength:1200,rows:4},'textarea');
  const message=statusNode(),buttons=create('div','prep-actions'),submit=create('button','btn','Enregistrer');
  submit.type='submit';buttons.append(submit,action('Annuler',()=>{if(busy)return;activeEditor=false;editBox.replaceChildren();}));
  form.append(grid,buttons,message);
  form.onsubmit=async e=>{
   e.preventDefault();if(busy)return;
   try{
    const next={...r};
    for(const [k,c] of Object.entries(values))next[k]=['latitude','longitude'].includes(k)?(c.value===''?null:Number(c.value)):c.value;
    const valid=normalizeRecord(kind,next),doc=structuredClone(snapshot.document);
    if(record)doc[kind]=doc[kind].map(x=>x.id===record.id?valid:x);else doc[kind].push(valid);
    normalizePlan(doc);
    submit.disabled=true;
    if(kind==='events'){date=valid.date;}
    await commit(doc,message);
   }catch(e){message.textContent=planError(e);}
   finally{submit.disabled=false;}
  };
  editBox.scrollIntoView?.({block:'start',behavior:'smooth'});
 }
 function remove(kind,r){
  if(!mayNavigate())return;
  const doc=structuredClone(snapshot.document);
  if(kind==='places'&&doc.events.some(e=>e.place_id===r.id)||kind==='stages'&&doc.events.some(e=>e.stage_id===r.id)){
   status.textContent='Suppression refusée : cette fiche est liée au planning. Retire d’abord les liens.';return;
  }
  if(!confirm('Supprimer définitivement cette fiche du carnet partagé ?'))return;
  doc[kind]=doc[kind].filter(x=>x.id!==r.id);void commit(doc);
 }
 function controls(kind,r){const row=create('div','prep-actions');row.append(action('Modifier',()=>edit(kind,r)),action('Supprimer',()=>remove(kind,r)));return row;}
 function drawPlaces(){
  const toolbar=create('div','prep-actions');
  const search=create('input','account-control');search.type='search';search.placeholder='Rechercher un lieu ou une ville…';search.value=query;search.setAttribute('aria-label','Rechercher un lieu');
  const [catL,cat]=selectField('Catégorie',[['','Toutes'],...choices(CATEGORIES)],category);
  const [prioL,prio]=selectField('Priorité',[['','Toutes'],...choices(PRIORITIES)],priority);
  const [statusL,statusSelect]=selectField('Statut du lieu',[['','Tous'],...choices(VISIT_STATUSES)],visitStatus);
  const [favL,fav]=selectField('Favoris',[['','Tous'],['oui','Coups de cœur']],favorite);
  const list=create('div','prep-cards'),count=text('p','','hint');toolbar.append(action('Ajouter un lieu',()=>edit('places'),true),search,catL,prioL,statusL,favL);content.append(toolbar,count,list);
  function filter(){
   query=search.value;category=cat.value;priority=prio.value;visitStatus=statusSelect.value;favorite=fav.value;
   list.replaceChildren();const q=query.trim().toLocaleLowerCase('fr-FR');
   const found=snapshot.document.places.filter(p=>(!category||p.category===category)&&(!priority||p.priority===priority)&&(!visitStatus||p.visit_status===visitStatus)&&(!favorite||p.favorite==='oui')&&matchesPlace(p,q)).sort((a,b)=>a.city.localeCompare(b.city)||a.name.localeCompare(b.name));
   count.textContent=found.length+' lieu(x) sur '+snapshot.document.places.length;
   for(const p of found){
    const c=create('article','prep-card'),meta=[p.city,p.state,CATEGORIES[p.category]].filter(Boolean).join(' · ');
    c.append(text('span',PRIORITIES[p.priority],'prep-tag'),text('h3',p.name),text('p',meta,'hint'));
    if(p.address)c.append(text('p',p.address));if(p.notes)c.append(text('p',p.notes,'prep-notes'));
    const details=create('details','poi-library-details');details.append(text('summary','Fiche touristique'));appendPOIDetails(details,p);c.append(details);
    const row=controls('places',p),map=mapLink(p),url=p.url?safeLink(p.url,'Site web'):null;
    row.append(action('Planifier',()=>{if(!mayNavigate())return;tab='planning';view='day';draw();edit('events',null,{date,title:p.name,category:p.category,place_id:p.id});},true));
    if(map)row.append(map);if(url)row.append(url);c.append(row);list.append(c);
   }
   if(!found.length)list.append(text('p','Aucun lieu correspondant. Ajoute des lieux ou importe un fichier.','hint'));
  }
  search.oninput=filter;cat.onchange=filter;prio.onchange=filter;statusSelect.onchange=filter;fav.onchange=filter;filter();
 }
 function drawStages(){
  content.append(action('Ajouter une étape',()=>edit('stages'),true));
  const list=create('div','prep-cards');
  for(const s of [...snapshot.document.stages].sort((a,b)=>a.start_date.localeCompare(b.start_date)||a.name.localeCompare(b.name))){
   const c=create('article','prep-card');c.append(text('span',dateLabel(s.start_date,{day:'numeric',month:'short'})+' → '+dateLabel(s.end_date,{day:'numeric',month:'short'}),'prep-tag'),text('h3',s.name),text('p',[s.city,s.state].filter(Boolean).join(' · '),'hint'));
   if(s.notes)c.append(text('p',s.notes,'prep-notes'));const row=controls('stages',s);
   row.append(action('Voir le planning',()=>{if(!mayNavigate())return;date=s.start_date;tab='planning';view='day';draw();}));c.append(row);list.append(c);
  }
  if(!list.children.length)list.append(text('p','Aucune étape enregistrée.','hint'));content.append(list);
 }
 function dateButton(d,showCount=true){
  const n=dayItems(snapshot.document,d).filter(isProgramEvent).length,b=action(dateLabel(d,{weekday:'short',day:'numeric'})+(showCount?' · '+n:''),()=>{if(!mayNavigate())return;date=d;view='day';draw();},d===date);
  return b;
 }
 function eventCard(e,conflicts){
  const c=create('article','prep-card prep-event'),place=snapshot.document.places.find(p=>p.id===e.place_id),stage=snapshot.document.stages.find(s=>s.id===e.stage_id);
  c.append(text('span',(e.start||'Horaire libre')+(e.end?' – '+e.end:''),'prep-tag'),text('h3',e.title),text('p',CATEGORIES[e.category]+' · '+STATUSES[e.status]+(duration(e)!==null?' · '+minutes(duration(e)):''),'hint'));
  if(place||stage)c.append(text('p',[place?.name,stage?.name].filter(Boolean).join(' · ')));
  if(conflicts.has(e.id))c.append(text('p','Chevauchement horaire','prep-warning'));
  if(e.notes)c.append(text('p',e.notes,'prep-notes'));
  const row=controls('events',e);if(e.status!=='annule')row.append(action(e.status==='fait'?'Rétablir comme prévu':'Marquer comme réalisée',()=>toggleDone(e)));if(place){const map=mapLink(place);if(map)row.append(map);}c.append(row);return c;
 }
 async function toggleDone(e){if(busy||!mayNavigate())return false;const doc=structuredClone(snapshot.document),row=doc.events.find(x=>x.id===e.id);if(!row)return false;row.status=row.status==='fait'?(isDayTask(row)?'a_confirmer':'prevu'):'fait';return commit(doc);}
 function drawLogistics(kind){
  const lodging=kind==='stays',category=lodging?'hebergement':'aeroport',suffix=lodging?'-lodging':'-flight';
  content.append(text('h3',lodging?'Hébergements du voyage':'Vols et aéroports'),text('p','Informations privées importées depuis les fiches journalières. Aucun billet ni réservation n’est généré.','hint'),action('Importer une fiche journalière',()=>switchTab('daily'),true));
  const rows=snapshot.document.events.filter(e=>isDayMeta(e)&&e.id.endsWith(suffix)).sort((a,b)=>a.date.localeCompare(b.date));
  for(const e of rows){const c=create('article','prep-card');c.append(text('h3',dateLabel(e.date)),text('p',e.notes,'prep-notes'),controls('events',e),action('Voir la journée',()=>{if(!mayNavigate())return;date=e.date;view='day';tab='planning';draw();}));content.append(c);}
  const locations=snapshot.document.places.filter(p=>p.category===category);for(const p of locations){const c=create('article','prep-card');c.append(text('h3',p.name),text('p',[p.city,p.address].filter(Boolean).join(' · ')),controls('places',p));content.append(c);}
  if(!rows.length&&!locations.length)content.append(text('p','Aucune information enregistrée pour le moment.','hint'));
 }
 function dayBlock(d,full=true){
  const items=dayItems(snapshot.document,d),events=items.filter(isProgramEvent),meta=items.filter(isDayMeta),tasks=items.filter(isDayTask),conflicts=overlaps(events),block=create('section','prep-day');

  const head=create('div','prep-day-head');head.append(text('h3',dateLabel(d)),action('+ Activité',()=>edit('events',null,{date:d}),true));block.append(head);
  const stages=snapshot.document.stages.filter(s=>d>=s.start_date&&d<=s.end_date);if(stages.length)block.append(text('p',stages.map(s=>s.name).join(' · '),'hint'));
  if(full){
   const title=meta.find(x=>x.id.endsWith('-title'));
   if(title){const hero=create('div','daily-heading');hero.append(text('h3',title.title),controls('events',title));block.append(hero);}
   const info=meta.filter(e=>!e.id.endsWith('-title'));if(info.length){const grid=create('div','daily-grid');for(const e of info){const c=create('article','prep-card daily-info');c.append(text('h4',e.title),text('p',e.notes,'prep-notes'),controls('events',e));grid.append(c);}block.append(grid);}
   if(tasks.length){const checklist=create('section','prep-card daily-checklist');checklist.append(text('h3','À préparer · '+tasks.filter(x=>x.status==='fait').length+'/'+tasks.length));for(const e of tasks){const line=create('div','daily-task');const [l,check]=field(e.title,'input',{type:'checkbox',checked:e.status==='fait'});check.onchange=async()=>{check.disabled=true;const ok=await toggleDone(e);if(!ok)check.checked=e.status==='fait';check.disabled=false;};line.append(l);if(e.notes)line.append(text('p',e.notes,'hint'));line.append(controls('events',e));checklist.append(line);}block.append(checklist);}
   if(events.length)block.append(text('h3','Programme'));
   for(const e of events)block.append(eventCard(e,conflicts));
  }
  else {for(const e of events)block.append(text('p',(e.start?e.start+' · ':'')+e.title+(e.status==='annule'?' (annulé)':'')));}
  if(!events.length)block.append(text('p','Aucune activité prévue.','hint'));return block;
 }
 function drawPlanning(){
  const nav=create('div','prep-actions'),[viewLabel,selector]=selectField('Affichage',choices(views),view);
  selector.onchange=()=>{if(!mayNavigate()){selector.value=view;return}view=selector.value;try{localStorage.setItem('loulous.plan.view',view)}catch{}draw();};
  const prev=action('← Précédent',()=>{if(!mayNavigate())return;date=DAYS[Math.max(0,DAYS.indexOf(date)-1)];draw();});
  const next=action('Suivant →',()=>{if(!mayNavigate())return;date=DAYS[Math.min(DAYS.length-1,DAYS.indexOf(date)+1)];draw();});
  prev.disabled=date===DAYS[0];next.disabled=date===DAYS.at(-1);
  nav.append(viewLabel,prev,action('Aujourd’hui',()=>{if(!mayNavigate())return;const today=dateNow();date=DAYS.includes(today)?today:today<DAYS[0]?DAYS[0]:DAYS.at(-1);view='day';draw();if(!DAYS.includes(today))status.textContent='Aujourd’hui est hors voyage : affichage de la journée la plus proche.';}),next,action('Ajouter une activité',()=>edit('events',null,{date}),true));
  if(context.openModule&&!settings.disabled.includes('map'))nav.append(action('Voir cette journée sur la carte',()=>{if(mayNavigate())context.openModule('map',true,{date});}));
  nav.append(action('Importer une fiche journalière',()=>switchTab('daily'),true),action('Préremplir le voyage 2027',()=>switchTab('import')));
  content.append(nav,text('p','Heures locales à chaque destination · pas de conversion automatique de fuseau.','hint'));
  if(view==='day'){
   const dateStrip=create('div','prep-dates');DAYS.forEach(d=>dateStrip.append(dateButton(d)));content.append(dateStrip,dayBlock(date));
  }else if(view==='month'){
   const grid=create('div','prep-calendar');for(const d of ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'])grid.append(text('strong',d));
   const offset=(new Date('2027-07-01T12:00Z').getUTCDay()+6)%7;
   for(let i=0;i<offset;i++)grid.append(text('span',''));
   for(let i=1;i<=31;i++){const d='2027-07-'+String(i).padStart(2,'0');if(DAYS.includes(d))grid.append(dateButton(d));else grid.append(text('span',String(i),'hint'));}
   content.append(text('h3','Juillet 2027'),grid);
  }else if(view==='week'){
   const weekday=(new Date(date+'T12:00Z').getUTCDay()+6)%7,start=new Date(date+'T12:00Z');start.setUTCDate(start.getUTCDate()-weekday);
   const week=create('div','prep-week');for(let i=0;i<7;i++){const d=new Date(start);d.setUTCDate(start.getUTCDate()+i);const iso=d.toISOString().slice(0,10);if(DAYS.includes(iso))week.append(dayBlock(iso,false));}content.append(week);
  }else if(view==='summary'){
   const table=create('table','prep-table'),h=create('thead',''),hr=create('tr','');
   for(const label of ['Journée','Étapes','Activités','Durée renseignée'])hr.append(text('th',label));h.append(hr);table.append(h);const body=create('tbody','');
   for(const d of DAYS){const ev=dayItems(snapshot.document,d).filter(e=>isProgramEvent(e)&&e.status!=='annule'),r=create('tr',''),cell=create('td','');cell.append(dateButton(d,false));r.append(cell,text('td',snapshot.document.stages.filter(s=>d>=s.start_date&&d<=s.end_date).map(s=>s.name).join(', ')||'—'),text('td',String(ev.length)),text('td',minutes(ev.reduce((n,e)=>n+(duration(e)||0),0))));body.append(r);}
   table.append(body);const wrap=create('div','prep-table-wrap');wrap.append(table);content.append(wrap);
  }else{
   const list=create('div',view==='timeline'?'prep-timeline':'prep-list');
   for(const d of DAYS)list.append(dayBlock(d,view==='list'));content.append(list);
  }
 }
 function drawImport(){
  const c=create('div','prep-card'),input=create('input','account-control');input.type='file';input.accept='.json,.csv';input.setAttribute('aria-label','Fichier de lieux ou planning');
  const msg=statusNode(),preview=create('div','prep-import-preview');
  let pending=null,readSequence=0;
  const apply=action('Importer les nouvelles fiches',async()=>{if(pending&&confirm('Ajouter les fiches à ton carnet partagé ? Aucune fiche existante ne sera écrasée.')){apply.disabled=true;await commit(pending.document,msg);apply.disabled=false;}},true);apply.disabled=true;
  input.onchange=async()=>{
   const seq=++readSequence;pending=null;apply.disabled=true;preview.replaceChildren();msg.textContent='';
   const file=input.files?.[0];if(!file)return;
   try{
    if(file.size>1000000)throw new Error('Fichier trop volumineux.');
    const merged=mergePlan(snapshot.document,readImport(await file.text(),file.name));
    if(!live()||seq!==readSequence)return;
    pending=merged;const c=merged.counts;
    preview.append(text('p',c.places+' lieu(x), '+c.stages+' étape(s), '+c.events+' activité(s) à ajouter. '+c.skipped+' fiche(s) identique(s) ignorée(s).'));
    const existing=snapshot.document;
    const added=merged.document.stages.filter(s=>!existing.stages.some(p=>p.id===s.id));
    if(added.length){const table=create('div','prep-import-preview');table.append(text('h4','Étapes ajoutées'));
     for(const s of added){table.append(text('p',dateLabel(s.start_date,{day:'numeric',month:'short'})+' → '+dateLabel(s.end_date,{day:'numeric',month:'short'})+' · '+s.name));
      if(existing.stages.some(x=>x.city&&x.city.toLowerCase()===s.city.toLowerCase()&&x.start_date<=s.end_date&&x.end_date>=s.start_date))table.append(text('p','Attention : une étape de la même ville et période existe déjà. Vérifie avant de confirmer.','prep-warning'));
     }preview.append(table);}
    apply.disabled=c.places+c.stages+c.events===0;
   }catch(e){if(seq===readSequence)msg.textContent=planError(e);}
  };
  const actions=create('div','prep-actions');actions.append(action('Modèle JSON',()=>downloadText('modele-preparation-USA.json',JSON.stringify(jsonTemplate,null,2))),action('Modèle CSV lieux',()=>downloadText('modele-lieux-USA.csv','id;name;city;state;category;priority;address;latitude;longitude;url;notes;description;history;anecdotes;practical;opening_hours;price;visit_duration;reservation_url;source;verified_at;visit_status;favorite;marker_symbol;marker_color\n', 'text/csv;charset=utf-8')),action('Exporter mon carnet JSON',()=>{if(confirm('Le fichier exporté contient des données privées non chiffrées. Télécharger sur cet appareil personnel ?'))downloadText('carnet-USA-2027.json',JSON.stringify(snapshot.document,null,2));}));
  const seed=create('section','prep-card');
  seed.append(text('h3','Préremplir ton voyage'),text('p','Choisis le fichier JSON privé de ton itinéraire fourni avec la version. Vérifie l’aperçu puis confirme. Conserve ce fichier hors du dépôt public GitHub : les dates et informations détaillées doivent rester privées.'));
  content.append(seed);
  c.append(text('h3','Importer et exporter'),text('p','JSON : lieux, étapes et activités. CSV : uniquement les lieux. Import par identifiant, aperçu avant enregistrement ; aucun écrasement automatique.','hint'),actions,input,preview,apply,msg);content.append(c);
 }
 await reload();
}
