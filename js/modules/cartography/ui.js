import {create} from '../../utils/dom.js';
import {button,selectField,field} from '../../components/account-ui.js';
import {profile} from '../../core/session.js';
import {allowedSpace} from '../../core/permissions.js';
import {settings} from '../../services/settings.js';
import {loadPlan,planError} from '../../services/plan.js';
import {DAYS,dateLabel} from '../preparation/model.js';
import {makeRecords,filterRecords,validPoint,recordKey,kindLabel,glyph,CATEGORIES,PRIORITIES,STATUSES} from './model.js';
import {styles,styleChoices,loadEngine} from './providers.js';
import {readPrefs,savePrefs} from './preferences.js';

let disposeCurrent=()=>{};
export function disposeMap(){disposeCurrent();disposeCurrent=()=>{}}
export function renderMap(box,space,openModule,engine=loadEngine){
 disposeMap();
 const uid=profile?.id,traveler=space==='traveler';
 if(!allowedSpace(profile,space)||!['traveler','visitor'].includes(space))return;
 let closed=false,map=null,lib=null,markers=[],records=[],plan=null,selected=null,loadEpoch=0,engineEpoch=0,ready=false,timeout=null,expanded=false;
 let prefs=readPrefs(uid);
 const permitted=()=>!closed&&profile?.id===uid&&allowedSpace(profile,space);
 const panel=create('section','map-module'),heading=create('div','module-heading');
 heading.append(create('h2','','Carte du voyage'),create('p','',traveler?'Explore les lieux et étapes de ton carnet.':'Explore les destinations présentées publiquement. Les données privées du carnet ne sont pas chargées.'));
 const toolbar=create('div','map-toolbar'),filters=create('div','map-filters'),shell=create('div','map-shell'),layout=create('div','map-layout'),canvas=create('div','map-canvas'),sidebar=create('aside','map-sidebar'),list=create('div','map-results'),detail=create('div','map-detail');
 canvas.setAttribute('aria-label','Carte interactive du voyage');canvas.setAttribute('role','region');
 const status=create('p','map-status','Initialisation de la carte…');status.setAttribute('role','status');
 const info=create('p','map-info');info.setAttribute('role','status');
 const prefStatus=create('p','hint');prefStatus.setAttribute('role','status');
 const [styleL,styleControl]=selectField('Fond de carte',styleChoices,prefs.style);
 const [searchL,search]=field('Rechercher un lieu','input',{type:'search',placeholder:'Nom, ville, État…'});
 const [kindL,kind]=selectField('Afficher',[['','Tous'],['place','Lieux'],['stage','Étapes']],'');
 const [catL,cat]=selectField('Catégorie',[['','Toutes'],...Object.entries(CATEGORIES)],'');
 const [prioL,prio]=selectField('Priorité',[['','Toutes'],...Object.entries(PRIORITIES)],'');
 const [statusL,statusFilter]=selectField('Statut de visite',[['','Tous'],...Object.entries(STATUSES)],'');
 const [dayL,day]=selectField('Journée',[['','Voyage entier'],...DAYS.map(d=>[d,dateLabel(d,{day:'numeric',month:'short'})])],'');
 const [stageL,stage]=selectField('Étape',[['','Toutes']],'');
 const [viewL,view]=selectField('Vue',[['all','Carte générale'],['day','Carte de la journée'],['stage','Carte par étape']],'all');
 const [sizeL,size]=selectField('Marqueurs',[['normal','Normaux'],['large','Grands']],prefs.markerSize);
 const fitBtn=button('Recentrer',()=>fit(),'btn outline'),fullBtn=button('Plein écran',()=>toggleFull(!expanded),'btn outline'),retry=button('Relancer la carte',()=>void startEngine(),'btn outline');
 const refresh=button('Actualiser le carnet',()=>void readPlan(),'btn outline');
 const clear=button('Effacer les filtres',()=>{for(const x of [search,kind,cat,prio,statusFilter,day,stage])x.value='';view.value='all';updateView();renderResults(true)},'btn outline');
 const selectedStyle=create('p','hint');
 function styleText(){selectedStyle.textContent='Fond affiché : '+styles[prefs.style].actual+(prefs.style==='topographic'?' · Topographie non disponible dans cette version.':'')}
 toolbar.append(styleL,sizeL,fitBtn,fullBtn,retry);retry.hidden=true;
 if(traveler){toolbar.append(refresh);if(!settings.disabled.includes('visits'))toolbar.append(button('Bibliothèque de lieux',()=>openModule('visits',true),'btn outline'));}
 filters.append(searchL);
 if(traveler)filters.append(viewL,kindL,catL,prioL,statusL,dayL,stageL);
 filters.append(clear);
 sidebar.append(info,detail,list);layout.append(canvas,sidebar);
 shell.append(toolbar,selectedStyle,prefStatus,status,filters,layout);
 panel.append(heading,shell,create('p','hint',traveler?'Les marqueurs utilisent uniquement les coordonnées enregistrées. Les centres des étapes connues sont approximatifs. Aucun trajet routier n’est calculé.':'Les marqueurs représentent des centres-villes approximatifs, pas une position actuelle ni un itinéraire.'));
 box.append(panel);
 styleText();
 function updateView(){
  dayL.hidden=!traveler||view.value!=='day';stageL.hidden=!traveler||view.value!=='stage';
  if(view.value==='all'){day.value='';stage.value=''}
  if(view.value==='day'){stage.value='';if(!day.value)day.value=DAYS[0]}
  if(view.value==='stage'){day.value='';if(!stage.value&&plan?.stages.length)stage.value=plan.stages[0].id}
 }
 updateView();
 const visible=()=>filterRecords(records,{search:search.value,kind:traveler?kind.value:'',category:traveler?cat.value:'',priority:traveler?prio.value:'',status:traveler?statusFilter.value:'',day:traveler?day.value:'',stage:traveler?stage.value:''});
 const motion=()=>document.documentElement.dataset.reduceMotion==='true'||matchMedia('(prefers-reduced-motion: reduce)').matches?0:450;
 function removeMarkers(){for(const m of markers)m.remove();markers=[]}
 function fit(){
  if(!map||!ready||!permitted())return;
  const pts=visible().filter(validPoint);
  if(!pts.length){map.easeTo({center:[-119,39],zoom:4,pitch:0,bearing:0,duration:motion()});return}
  if(pts.length===1){map.easeTo({center:[pts[0].longitude,pts[0].latitude],zoom:10,duration:motion()});return}
  const xs=pts.map(p=>p.longitude),ys=pts.map(p=>p.latitude);
  if(Math.max(...xs)===Math.min(...xs)&&Math.max(...ys)===Math.min(...ys)){map.easeTo({center:[xs[0],ys[0]],zoom:10,duration:motion()});return}
  map.fitBounds([[Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]],{padding:55,maxZoom:12,duration:motion()});
 }
 function toggleFull(on){
  if(!permitted()&&on)return;
  expanded=on;on?shell.classList.add('is-expanded'):shell.classList.remove('is-expanded');
  fullBtn.textContent=on?'Quitter le plein écran':'Plein écran';fullBtn.setAttribute('aria-pressed',String(on));
  if(on)document.body.classList.add('map-expanded');else document.body.classList.remove('map-expanded');
  requestAnimationFrame(()=>{if(map&&permitted())map.resize()});
  fullBtn.focus();
 }
 function onKey(e){if(e.key==='Escape'&&expanded)toggleFull(false)}
 document.addEventListener('keydown',onKey);
 function choose(r,move=true){
  if(!permitted())return;
  selected=recordKey(r);detail.replaceChildren(create('h3','',r.name),create('p','map-meta',kindLabel(r)+' · '+[r.city,r.state].filter(Boolean).join(', ')));
  if(validPoint(r))detail.append(create('p','hint',(r.approximate?'Centre-ville approximatif : ':'GPS : ')+r.latitude.toFixed(5)+', '+r.longitude.toFixed(5)));
  else detail.append(create('p','hint','Coordonnées cartographiables manquantes.'));
  if(traveler){
   if(r.priority)detail.append(create('p','',PRIORITIES[r.priority]));
   if(r.start_date)detail.append(create('p','',dateLabel(r.start_date)+' — '+dateLabel(r.end_date)));
   if(r.address)detail.append(create('p','',r.address));
   if(r.notes)detail.append(create('p','map-note',r.notes));
   const events=r.events.filter(e=>(!day.value||e.date===day.value)&&(!stage.value||e.stage_id===stage.value)&&(!statusFilter.value||e.status===statusFilter.value));
   if(events.length){detail.append(create('h4','','Activités associées'));const ul=create('ul','map-events');for(const e of events)ul.append(create('li','',dateLabel(e.date,{day:'numeric',month:'short'})+' '+(e.start||'')+' · '+e.title+' · '+STATUSES[e.status]));detail.append(ul)}
  }
  detail.append(button('Fermer la fiche',()=>{selected=null;detail.replaceChildren()},'btn outline'));
  if(move&&map&&ready&&validPoint(r))map.easeTo({center:[r.longitude,r.latitude],zoom:Math.max(map.getZoom(),10),duration:motion()});
 }
 function drawMarkers(rows){
  removeMarkers();if(!map||!ready||!permitted())return;
  for(const r of rows.filter(validPoint)){
   const el=create('button','map-marker map-marker-'+(r.category||r.kind),glyph(r));
   el.type='button';el.setAttribute('aria-label',r.name+(r.approximate?' (approximatif)':''));el.title=r.name;
   if(prefs.markerSize==='large')el.classList.add('large');
   el.onclick=e=>{e.stopPropagation();choose(r,false)};
   markers.push(new lib.Marker({element:el,anchor:'center'}).setLngLat([r.longitude,r.latitude]).addTo(map));
  }
 }
 function renderResults(recenter=false){
  if(!permitted())return;
  const rows=visible(),mapped=rows.filter(validPoint).length;
  info.textContent=rows.length+' résultat(s) · '+mapped+' sur la carte · '+(rows.length-mapped)+' sans coordonnées';
  const keep=rows.find(r=>recordKey(r)===selected);
  if(keep)choose(keep,false);else{selected=null;detail.replaceChildren()}
  list.replaceChildren();
  if(!rows.length)list.append(create('p','hint',traveler?'Aucun résultat. Ajoute des lieux dans le carnet ou modifie les filtres.':'Aucune destination correspondante.'));
  for(const r of rows){
   const b=create('button','map-result');b.type='button';
   b.append(create('span','map-result-symbol',glyph(r)),create('span','map-result-name',r.name),create('small','',kindLabel(r)+' · '+[r.city,r.state].filter(Boolean).join(', ')+(validPoint(r)?r.approximate?' · approximatif':'':' · sans GPS')));
   b.onclick=()=>choose(r);list.append(b);
  }
  drawMarkers(rows);if(recenter)fit();
 }
 async function readPlan(){
  if(!traveler||!permitted())return;
  const stamp=++loadEpoch;
  refresh.disabled=true;records=[];plan=null;selected=null;renderResults();info.textContent='Chargement du carnet privé…';
  try{
   const response=await loadPlan();if(!permitted()||stamp!==loadEpoch)return;
   plan=response.document;records=makeRecords(plan,true);
   const previous=stage.value;stage.replaceChildren();
   for(const [id,name] of [['','Toutes'],...plan.stages.map(s=>[s.id,s.name])]){const opt=create('option','',name);opt.value=id;stage.append(opt)}
   stage.value=plan.stages.some(s=>s.id===previous)?previous:'';
   renderResults(true);
  }catch(e){if(permitted()&&stamp===loadEpoch){records=[];renderResults();info.textContent='Carnet non chargé : '+planError(e)}}
  finally{if(permitted()&&stamp===loadEpoch)refresh.disabled=false}
 }
 function removeMap(){clearTimeout(timeout);timeout=null;removeMarkers();if(map){map.remove();map=null}ready=false;canvas.replaceChildren()}
 function fail(message){removeMap();status.textContent=message+' La liste des lieux reste disponible.';retry.hidden=false;fitBtn.disabled=true}
 async function startEngine(){
  if(!permitted())return;
  const stamp=++engineEpoch;removeMap();retry.hidden=true;fitBtn.disabled=true;status.textContent='Chargement du moteur MapLibre et du fond OpenFreeMap…';
  try{
   lib=await engine();if(!permitted()||stamp!==engineEpoch)return;
   const candidate=new lib.Map({container:canvas,style:styles[prefs.style].url,center:[-119,39],zoom:4,maxPitch:60,dragRotate:prefs.rotation,pitchWithRotate:prefs.rotation,attributionControl:true});
   map=candidate;
   function current(){return permitted()&&stamp===engineEpoch&&map===candidate}
   candidate.addControl(new lib.NavigationControl({visualizePitch:true,showCompass:prefs.rotation}),'top-right');
   candidate.addControl(new lib.ScaleControl({unit:'metric'}),'bottom-left');
   if(!prefs.rotation){candidate.touchZoomRotate.disableRotation();candidate.touchPitch?.disable();candidate.keyboard?.disableRotation?.()}
   timeout=setTimeout(()=>{if(current()&&!ready)fail('Le fond cartographique n’a pas répondu.')},25000);
   candidate.on('load',()=>{if(!current())return;clearTimeout(timeout);ready=true;fitBtn.disabled=false;status.textContent='Carte disponible · OpenFreeMap';retry.hidden=true;renderResults(true)});
   candidate.on('error',()=>{if(!current())return;status.textContent='Certaines ressources cartographiques sont indisponibles. Réessaie si le fond ne s’affiche pas.';retry.hidden=false});
   candidate.on('style.load',()=>{if(!current()||!ready)return;clearTimeout(timeout);status.textContent='Carte disponible · OpenFreeMap';retry.hidden=true});
  }catch{if(permitted()&&stamp===engineEpoch)fail('Moteur cartographique indisponible (installation, réseau ou WebGL).')}
 }
 styleControl.onchange=()=>{
  const previous=styles[prefs.style].url;prefs={...prefs,style:styleControl.value};
  if(!Object.hasOwn(styles,prefs.style))prefs.style='topographic';
  styleText();prefStatus.textContent=savePrefs(uid,prefs)?'Fond mémorisé sur cet appareil.':'Préférence non enregistrée.';
  if(map&&ready&&previous!==styles[prefs.style].url){
   status.textContent='Changement de fond…';retry.hidden=false;
   try{map.setStyle(styles[prefs.style].url);clearTimeout(timeout);timeout=setTimeout(()=>{if(permitted()){status.textContent='Fond non confirmé. Tu peux relancer la carte.';retry.hidden=false}},25000)}catch{fail('Changement de fond impossible.')}
  }else if(!ready)void startEngine();
 };
 size.onchange=()=>{prefs={...prefs,markerSize:size.value};prefStatus.textContent=savePrefs(uid,prefs)?'Taille mémorisée.':'Préférence non enregistrée.';renderResults()};
 search.oninput=()=>renderResults();
 for(const x of [kind,cat,prio,statusFilter,day,stage])x.onchange=()=>renderResults(true);
 view.onchange=()=>{updateView();renderResults(true)};
 disposeCurrent=()=>{closed=true;loadEpoch++;engineEpoch++;document.removeEventListener('keydown',onKey);if(expanded){document.body.classList.remove('map-expanded');shell.classList.remove('is-expanded')}removeMap();records=[];plan=null;selected=null;detail.replaceChildren();list.replaceChildren()};
 if(traveler)void readPlan();else{records=makeRecords(null,false);renderResults()}
 void startEngine();
}
