import {visitorSegments,segmentScope} from './visitor-route.js?v=0.8.30';
import {photoLayer} from './photos.js?v=0.8.30';
import {mapPoint,measure,initialDay,daySummary,routeGeometry} from './tools.js?v=0.8.30';
import {readShared,drawShared} from '../geo-sharing/shared.js?v=0.8.30';
import {sharedRecords,STATUSES as GEO_STATUSES} from '../geo-sharing/model.js?v=0.8.30';
import {Auth} from '../../services/auth.js?v=0.8.30';
import {normalize as normalizeRoutes} from '../trips/model.js?v=0.8.30';
import {CITY_LIST,CITY_ROUTES,cityRecord,guideRecords,isCity,routeLine,nearbyPlaces,samePlace,GUIDE} from './guide.js?v=0.8.30';
import {VISIT_STATUSES,MARKER_COLORS} from '../preparation/poi.js?v=0.8.30';
import {appendPOIDetails,renderPOIEditor} from '../preparation/poi-ui.js?v=0.8.30';
import {create} from '../../utils/dom.js?v=0.8.30';
import {button,selectField,field} from '../../components/account-ui.js?v=0.8.30';
import {profile} from '../../core/session.js?v=0.8.30';
import {allowedSpace} from '../../core/permissions.js?v=0.8.30';
import {settings} from '../../services/settings.js?v=0.8.30';
import {loadPlan,savePlan,planError} from '../../services/plan.js?v=0.8.30';
import {DAYS,dateLabel,normalizePlan} from '../preparation/model.js?v=0.8.30';
import {makeRecords,filterRecords,validPoint,recordKey,kindLabel,glyph,CATEGORIES,PRIORITIES,STATUSES} from './model.js?v=0.8.30';
import {styles,styleChoices,loadEngine,mapStyle} from './providers.js?v=0.8.30';
import {readPrefs,savePrefs} from './preferences.js?v=0.8.30';

let disposeCurrent=()=>{};
export function disposeMap(){disposeCurrent();disposeCurrent=()=>{}}
export function renderMap(box,space,openModule,engine=loadEngine,context={}){
 disposeMap();
 const uid=profile?.id,traveler=space==='traveler';
 if(!allowedSpace(profile,space)||!['traveler','visitor'].includes(space))return;
 let closed=false,map=null,lib=null,markers=[],records=[],plan=null,selected=null,loadEpoch=0,engineEpoch=0,ready=false,timeout=null,expanded=false;
 let publicVisits=[],routes=[],shared=[],shareStamp=0,shareTimer=null,dayRouteId="",measureMode=false,measurePoints=[],measureMarkers=[],panelHidden=false;
 let prefs=readPrefs(uid),revision=null,saving=false,reading=false,editor=null,editRecord=null,draftMarker=null,placing=false;
 const permitted=()=>!closed&&profile?.id===uid&&allowedSpace(profile,space);
 const panel=create('section','map-module'),heading=create('div','module-heading');
 heading.append(create('h2','','Carte du voyage'),create('p','',traveler?'Explore les lieux et étapes de ton carnet.':'Explore les destinations présentées publiquement. Les données privées du carnet ne sont pas chargées.'));
 const toolbar=create('div','map-toolbar'),filters=create('div','map-filters'),shell=create('div','map-shell'),layout=create('div','map-layout'),canvas=create('div','map-canvas'),sidebar=create('aside','map-sidebar'),list=create('div','map-results'),detail=create('div','map-detail');
 canvas.setAttribute('aria-label','Carte interactive du voyage');canvas.setAttribute('role','region');
 const editBox=create('div','map-edit-box'),placementStatus=create('p','hint');placementStatus.setAttribute('role','status');
 const status=create('p','map-status','Initialisation de la carte…');status.setAttribute('role','status');
 const info=create('p','map-info');info.setAttribute('role','status');
 const prefStatus=create('p','hint');prefStatus.setAttribute('role','status');
 const [styleL,styleControl]=selectField('Fond de carte',styleChoices,prefs.style);
 const [searchL,search]=field('Rechercher un lieu','input',{type:'search',placeholder:'Nom, ville, adresse enregistrée…'});
 const [kindL,kind]=selectField('Afficher',[['','Tous'],['place','Lieux'],['stage','Étapes']],'');
 const [catL,cat]=selectField('Catégorie',[['','Toutes'],...Object.entries(CATEGORIES)],'');
 const [prioL,prio]=selectField('Priorité',[['','Toutes'],...Object.entries(PRIORITIES)],'');
 const [statusL,statusFilter]=selectField('Statut de visite',[['','Tous'],...Object.entries(STATUSES)],'');
 const [visitL,visitStatus]=selectField('Statut du lieu',[['','Tous'],...Object.entries(VISIT_STATUSES)],'');
 const [favL,fav]=selectField('Favoris',[['','Tous'],['oui','Coups de cœur']],'');
 const [dayL,day]=selectField('Journée',[['','Voyage entier'],...DAYS.map(d=>[d,dateLabel(d,{day:'numeric',month:'short'})])],'');
 const [stageL,stage]=selectField('Étape',[['','Toutes']],'');
 const [viewL,view]=selectField('Vue',[['all','Vue générale'],...CITY_LIST.map(c=>['city:'+c[0],'Vue '+c[0]]),...CITY_ROUTES.map(r=>[r.id,'Trajet '+r.name]),['places','Tous les lieux du carnet'],['day','Carte de la journée'],['stage','Carte par étape']],'all');
 const dayPanel=create('section','map-day-panel'),dayOverview=create('div','map-day-overview'),routeSelector=create('div','map-day-route'),connection=create('p','map-status'),toolsStatus=create('p','map-status'),legend=create('p','map-legend','Bleu continu : tracé planifié enregistré · orange pointillé : liaison indicative · violet : mesure locale.');
 const dayNav=create('div','map-day-nav');
 const prevDay=button('← Jour précédent',()=>changeDay(-1),'btn outline'),nextDay=button('Jour suivant →',()=>changeDay(1),'btn outline');
 const panelBtn=button('Masquer le panneau',()=>togglePanel(!panelHidden),'btn outline');
 const measureBtn=button('Mesurer A → B',()=>{if(!ready||placing||editor)return;clearMeasure();measureMode=true;measureBtn.setAttribute('aria-pressed','true');toolsStatus.textContent='Clique sur deux points pour mesurer leur distance à vol d’oiseau.';},'btn outline');
 const clearMeasureBtn=button('Effacer la mesure',()=>clearMeasure(),'btn outline');
 const legendBtn=button(prefs.legend?'Masquer la légende':'Afficher la légende',()=>{prefs={...prefs,legend:!prefs.legend};legend.hidden=!prefs.legend;legendBtn.textContent=prefs.legend?'Masquer la légende':'Afficher la légende';savePrefs(uid,prefs);},'btn outline');legend.hidden=!prefs.legend;
 const north=button('Nord',()=>{if(map&&ready)map.easeTo({bearing:0,pitch:0,duration:motion()});},'btn outline');
 const [sizeL,size]=selectField('Marqueurs',[['normal','Normaux'],['large','Grands']],prefs.markerSize);
 const fitBtn=button('Recentrer',()=>fit(),'btn outline'),fullBtn=button('Plein écran',()=>toggleFull(!expanded),'btn outline'),retry=button('Relancer la carte',()=>void startEngine(),'btn outline');
 const refresh=button('Actualiser le carnet',()=>void readPlan(),'btn outline');
 const sharedBox=create('div','geo-map-legend');
 const clear=button('Effacer les filtres',()=>{for(const x of [search,kind,cat,prio,statusFilter,visitStatus,fav,day,stage])x.value='';view.value='all';updateView();renderResults(true)},'btn outline');
 const add=button('Ajouter un lieu',()=>beginEdit(null),'btn'),place=button('Placer un nouveau lieu',()=>{if(!plan||saving)return;if(editor&&!confirm('Abandonner la fiche en cours ?'))return;cancelEdit();setPlacing(true)},'btn outline');
 const selectedStyle=create('p','hint');
 function styleText(){selectedStyle.textContent='Fond affiché : '+styles[prefs.style].actual}
 toolbar.append(styleL,fitBtn,north,fullBtn,panelBtn,legendBtn,retry);retry.hidden=true;
 const layers=create('div','visitor-layers');
 const [stageLabel,stageChoice]=selectField('Étape',[['all','Voyage entier'],...CITY_ROUTES.map(r=>[r.id,r.name]),...CITY_LIST.map(c=>['city:'+c[0],c[0]])],'all');
 function check(name,checked){const i=create('input');i.type='checkbox';i.checked=checked;const l=create('label','visitor-layer');l.append(i,create('span','',name));layers.append(l);return i;}
 const itinerary=check('Itinéraire',true),guideLayer=check('Lieux à visiter',false),visitedLayer=check('Lieux visités',true);
 function scopeCities(){const group=CITY_ROUTES.find(r=>r.id===stageChoice.value);return group?group.cities.map(c=>c[0]):stageChoice.value.startsWith('city:')?[stageChoice.value.slice(5)]:null;}
 const gallery=settings.disabled.includes('photos')?null:photoLayer(toolbar,uid,traveler,permitted,context,traveler?null:openModule);
 if(traveler){toolbar.append(button('Partage de la carte',()=>openModule('geo-sharing',true),'btn outline'),add,place,refresh);add.disabled=true;place.disabled=true;if(!settings.disabled.includes('trips'))toolbar.append(button('Trajets',()=>openModule('trips',true),'btn outline'));if(!settings.disabled.includes('visits'))toolbar.append(button('Bibliothèque de lieux',()=>openModule('visits',true),'btn outline'));}
 const advanced=create('details','map-advanced'),advancedFields=create('div','map-filters');advanced.append(create('summary','','Filtres et réglages avancés'),advancedFields);
 const viewNote=create('p','hint');
 if(traveler){
  filters.append(viewL,searchL);
  dayNav.append(prevDay,dayL,nextDay);
  if(!settings.disabled.includes('planning'))dayNav.append(button('Ouvrir cette journée dans le planning',()=>openModule('planning',true,{date:day.value}),'btn outline'));
  dayPanel.append(dayNav,dayOverview,routeSelector);
  advancedFields.append(kindL,catL,prioL,visitL,favL,statusL,stageL,sizeL,clear,measureBtn,clearMeasureBtn);
 }else{
  filters.append(stageLabel,layers,searchL);
  const change=()=>{gallery?.setScope?.(scopeCities());renderResults(true)};
  stageChoice.onchange=change;itinerary.onchange=guideLayer.onchange=visitedLayer.onchange=()=>renderResults(false);
 }
 sidebar.append(info,editBox,detail,list);layout.append(canvas,sidebar);
 shell.append(toolbar,connection,selectedStyle,prefStatus,status,filters,viewNote,...(traveler?[dayPanel,advanced]:[]),placementStatus,toolsStatus,legend,layout);
 if(!traveler){
  const progress=create('p','hint','Bleu continu : villes déclarées visitées aux deux extrémités. Orange pointillé : liaison prévue ou non confirmée. Lignes indicatives, aucun tracé GPS réel.');
  const current=button('Ville actuelle annoncée',()=>{const r=shared.find(x=>x.statuses.includes('current'));if(r&&map&&ready)map.easeTo({center:[r.longitude,r.latitude],zoom:10,duration:motion()});else progress.textContent='Aucune ville actuelle annoncée. Les lignes bleues indiquent des villes visitées, les pointillés des liaisons prévues ou non confirmées.'},'btn outline');
  toolbar.append(current);toolbar.append(progress);
 }
 panel.append(heading,sharedBox,shell,create('p','hint',traveler?'Les pancartes désignent les centres des villes. Les lieux du guide sont des suggestions, pas des visites réservées. Les tracés en tirets sont indicatifs.':'Les marqueurs représentent des centres-villes approximatifs, pas une position actuelle ni un itinéraire.'));
 box.append(panel);
 styleText();
 function showConnection(){connection.textContent=navigator.onLine===false?'Hors connexion · les fonds et annonces en ligne peuvent être indisponibles.':'Réseau disponible · carnet serveur actualisable.';}
 showConnection();window.addEventListener('online',showConnection);window.addEventListener('offline',showConnection);
 if(traveler&&DAYS.includes(context.date)){view.value='day';day.value=context.date;}
 function togglePanel(hide){panelHidden=hide;sidebar.hidden=hide;layout.classList[hide?'add':'remove']('map-only');panelBtn.textContent=hide?'Afficher le panneau':'Masquer le panneau';panelBtn.setAttribute('aria-pressed',String(hide));requestAnimationFrame(()=>{if(map&&permitted())map.resize()});}
 function changeDay(delta){if(view.value!=='day')return;const i=DAYS.indexOf(day.value),next=DAYS[Math.max(0,Math.min(DAYS.length-1,i+delta))];day.value=next;dayRouteId='';renderResults(true);}
 function updateView(){
  dayPanel.hidden=!traveler||view.value!=='day';dayL.hidden=false;stageL.hidden=!traveler||view.value!=='stage';
  if(!['day','stage'].includes(view.value)){day.value='';stage.value=''}
  if(view.value==='day'){stage.value='';if(!day.value)day.value=initialDay(plan,context.date)}
  if(view.value==='stage'){day.value='';if(!stage.value&&plan?.stages.length)stage.value=plan.stages[0].id}
 }
 updateView();
 const group=()=>CITY_ROUTES.find(r=>r.id===view.value);
 const city=()=>CITY_LIST.find(c=>'city:'+c[0]===view.value);
 const cityPins=()=>CITY_LIST.map(cityRecord);
 const allPlaces=()=>[...records.filter(r=>r.kind==='place'),...guideRecords(plan?.places||[])];
 const visible=()=>{
  let rows=traveler?records:[...records.filter(r=>!shared.some(x=>x.city===r.city)),...shared];
  if(traveler){
   const c=city(),g=group();
   if(c)rows=[cityRecord(c),...allPlaces().filter(r=>isCity(r,c))];
   else if(g){const trace=routeLine(g,routes);rows=[...g.cities.map(cityRecord),...nearbyPlaces(allPlaces(),trace.line).map(x=>x.p)];}
   else if(view.value==='places')rows=records.filter(r=>r.kind==='place');
   else if(view.value==='all')rows=search.value.trim()?[...cityPins(),...allPlaces()]:cityPins();
  }
  if(!traveler){
   const cities=scopeCities();
   if(cities)rows=rows.filter(r=>cities.includes(r.city));
   if(!visitedLayer.checked)rows=rows.filter(r=>r.kind!=='shared'||!r.statuses.includes('visited'));
   const known=guideRecords([]);
   if(guideLayer.checked)rows.push(...known.filter(r=>!publicVisits.includes(r.id)&&(!cities||cities.includes(r.city))));
   if(visitedLayer.checked)rows.push(...known.filter(r=>publicVisits.includes(r.id)&&(!cities||cities.includes(r.city))).map(r=>({...r,visited:true})));
  }
  return filterRecords(rows,{search:search.value,kind:traveler?kind.value:'',category:traveler?cat.value:'',priority:traveler?prio.value:'',status:traveler?statusFilter.value:'',visitStatus:traveler?visitStatus.value:'',favorite:traveler?fav.value:'',day:traveler?day.value:'',stage:traveler?stage.value:''});
 };
 function selectedDayRoute(){
  const list=routes.filter(r=>r.date===day.value&&r.stops.length>=2);
  return list.find(r=>r.id===dayRouteId)||(list.length===1?list[0]:null);
 }
 function routeFeatures(){
  if(!traveler)return itinerary.checked?segmentScope(visitorSegments(shared),scopeCities()):[];
  if(city()||['stage','places'].includes(view.value))return [];
  if(view.value==='day'){const r=selectedDayRoute(),t=routeGeometry(r);return t.line.length>=2?[{type:'Feature',properties:{actual:t.actual},geometry:{type:'LineString',coordinates:t.line}}]:[];}
  return (group()?[group()]:CITY_ROUTES).map(g=>{const t=routeLine(g,routes);return {type:'Feature',properties:{actual:t.actual},geometry:{type:'LineString',coordinates:t.line}}});
 }
 function drawLines(){
  if(!map||!ready||!permitted())return;
  try{const data={type:'FeatureCollection',features:routeFeatures()};const source=map.getSource('guide-lines');if(source)source.setData(data);else map.addSource('guide-lines',{type:'geojson',data});
   if(!map.getLayer?.('guide-solid'))map.addLayer({id:'guide-solid',type:'line',source:'guide-lines',filter:['==',['get','actual'],true],paint:{'line-color':'#236bd0','line-width':4}});
   if(!map.getLayer?.('guide-dashed'))map.addLayer({id:'guide-dashed',type:'line',source:'guide-lines',filter:['==',['get','actual'],false],paint:{'line-color':'#c46c24','line-width':3,'line-dasharray':[2,2]}});
   drawMeasurement();
  }catch{/* Le style peut être en cours de chargement. */}
 }
 function drawMeasurement(){
  if(!map||!ready||!permitted())return;
  const data={type:'FeatureCollection',features:measurePoints.length===2?[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:measurePoints}}]:[]};
  const source=map.getSource('measure-line');
  if(source)source.setData(data);else map.addSource('measure-line',{type:'geojson',data});
  if(!map.getLayer?.('measure-path'))map.addLayer({id:'measure-path',type:'line',source:'measure-line',paint:{'line-color':'#8c48c7','line-width':4,'line-dasharray':[2,1]}});
 }
 function removeMeasureMarkers(){for(const m of measureMarkers)m.remove();measureMarkers=[];}
 function clearMeasure(){measureMode=false;measurePoints=[];removeMeasureMarkers();measureBtn.setAttribute('aria-pressed','false');toolsStatus.textContent='';try{drawMeasurement()}catch{}}
 function addMeasure(p){
  if(measurePoints.length>=2)clearMeasure();measurePoints.push(p);
  const el=create('span','map-measure-pin',measurePoints.length===1?'A':'B');measureMarkers.push(new lib.Marker({element:el}).setLngLat(p).addTo(map));
  const coords=measurePoints.map((x,i)=>(i?'B':'A')+' '+x[1].toFixed(6)+', '+x[0].toFixed(6)).join(' · ');
  const d=measure(measurePoints);toolsStatus.textContent=d===null?coords+' · Clique sur B.':coords+' · Distance à vol d’oiseau : '+(d/1000).toFixed(2)+' km (non routière, non enregistrée).';
  if(d!==null){measureMode=false;measureBtn.setAttribute('aria-pressed','false');}
  try{drawMeasurement()}catch{}
 }
 function drawDay(){
  dayPanel.hidden=!traveler||view.value!=='day';if(dayPanel.hidden)return;
  prevDay.disabled=day.value===DAYS[0];nextDay.disabled=day.value===DAYS.at(-1);
  dayOverview.replaceChildren();routeSelector.replaceChildren();if(!plan){dayOverview.append(create('p','hint','Carnet non chargé.'));return;}
  const d=daySummary(plan,day.value),prog=create('progress','map-progress');prog.max=Math.max(1,d.total);prog.value=d.done;prog.setAttribute('aria-label','Activités réalisées');
  dayOverview.append(create('h3','',dateLabel(day.value)),prog,create('p','hint',d.done+'/'+d.total+' activités réalisées · '+d.taskDone+'/'+d.taskTotal+' tâches cochées'));
  if(d.next)dayOverview.append(create('p','','Prochaine activité non terminée : '+(d.next.start?d.next.start+' · ':'')+d.next.title));
  if(!d.program.length)dayOverview.append(create('p','hint','Aucune activité planifiée.'));
  const dayList=create('div','map-day-events');
  for(const e of d.program){const p=records.find(r=>r.kind==='place'&&r.id===e.place_id),b=button((e.start||'Horaire libre')+' · '+e.title+' · '+STATUSES[e.status],()=>{if(p){togglePanel(false);choose(p,true);}},'btn outline');b.disabled=!p;dayList.append(b);}
  dayOverview.append(dayList);
  const rs=routes.filter(r=>r.date===day.value&&r.stops.length>=2);
  if(rs.length){const chosen=selectedDayRoute();const [l,control]=selectField('Trajet planifié de la journée',[['','Choisir une variante'],...rs.map(r=>[r.id,r.name])],chosen?.id||'');control.onchange=()=>{dayRouteId=control.value;renderResults(true)};routeSelector.append(l);
   if(chosen){const t=routeGeometry(chosen);routeSelector.append(create('p','hint',t.actual?'Distance enregistrée : '+(t.distance/1000).toFixed(1)+' km · tracé planifié, pas GPS réalisé.':'Liaison indicative : '+(t.geometryDistance/1000).toFixed(1)+' km à vol d’oiseau entre repères.'));}
  }else routeSelector.append(create('p','hint','Aucun trajet planifié enregistré pour cette journée.'));
 }

 const motion=()=>document.documentElement.dataset.reduceMotion==='true'||matchMedia('(prefers-reduced-motion: reduce)').matches?0:450;
 function removeMarkers(){for(const m of markers)m.remove();markers=[]}
 function fit(){
  if(!map||!ready||!permitted())return;
  const pts=[...visible().filter(validPoint),...routeFeatures().flatMap(f=>f.geometry.coordinates.map(([longitude,latitude])=>({longitude,latitude})))];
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
 function onKey(e){if(e.key==='Escape'&&measureMode){clearMeasure();return}if(e.key==='Escape'&&placing){setPlacing(false);return}if(e.key==='Escape'&&expanded)toggleFull(false)}
 document.addEventListener('keydown',onKey);
 function choose(r,move=true){
  if(!permitted())return;
  if(panelHidden)togglePanel(false);selected=recordKey(r);detail.replaceChildren(create('h3','',r.name),create('p','map-meta',kindLabel(r)+' · '+[r.city,r.state].filter(Boolean).join(', ')));
  if(validPoint(r))detail.append(create('p','hint',(r.approximate?(r.kind==='guide'?'Repère touristique approximatif : ':'Centre-ville approximatif : '):'GPS : ')+r.latitude.toFixed(5)+', '+r.longitude.toFixed(5)));
  else detail.append(create('p','hint','Coordonnées cartographiables manquantes.'));
  if(r.kind==='shared')detail.append(create('p','',r.statuses.map(x=>GEO_STATUSES[x]).join(' · ')));
  if(!traveler&&r.kind==='guide'){
   detail.append(create('p','',r.visited?'Visite annoncée par un voyageur':'Suggestion du guide'),create('p','',r.description||''));
  }
  if(traveler){
   const publicGuide=GUIDE.find(g=>samePlace(r,g));
   if(publicGuide){
    const publish=button('Annoncer ce lieu comme visité',async()=>{
     if(!confirm('Partager la visite de '+publicGuide.name+' avec tous les membres connectés ?'))return;
     try{await Auth.rpc('loulous_guide_visits',{p_action:'share',p_place:publicGuide.id});if(permitted())publish.textContent='Visite annoncée';}catch{if(permitted())publish.textContent='Partage non confirmé';}
    },'btn outline');
    const withdraw=button('Retirer mon annonce',async()=>{
     try{await Auth.rpc('loulous_guide_visits',{p_action:'withdraw',p_place:publicGuide.id});if(permitted())publish.textContent='Annoncer ce lieu comme visité';}catch{if(permitted())withdraw.textContent='Retrait non confirmé';}
    },'btn outline');
    detail.append(publish,withdraw);
   }
   if(r.kind==='city'){detail.append(button('Ouvrir la vue '+r.city,()=>{view.value='city:'+r.city;resetFilters();renderResults(true)},'btn'));}
   if(r.kind==='guide'){appendPOIDetails(detail,r);const b=button('Ajouter au carnet',()=>void addGuide(r),'btn');b.disabled=!plan||saving;detail.append(b);}
   if(r.kind==='place'){appendPOIDetails(detail,r);detail.append(button('Modifier ce lieu',()=>beginEdit(r),'btn'),button('Supprimer ce lieu',()=>void deletePlace(r),'btn outline'));}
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
   const sign=['city','stage','destination','shared'].includes(r.kind);
   const el=create('button','map-marker '+(sign?'map-road-sign':'map-marker-'+(r.category||r.kind)),sign?(r.city||r.name):glyph(r));
   el.type='button';el.setAttribute('aria-label',r.name+(r.approximate?' (approximatif)':''));el.title=r.name;
   if(r.marker_color&&r.marker_color!=='auto'&&Object.hasOwn(MARKER_COLORS,r.marker_color))el.classList.add('map-color-'+r.marker_color);
   if(r.visited)el.classList.add('map-visited-poi');
   if(r.kind==='shared'){el.classList.add('map-shared-sign');el.title=r.name+' · '+r.statuses.map(x=>GEO_STATUSES[x]).join(' · ');}
   if(prefs.markerSize==='large')el.classList.add('large');
   el.onclick=e=>{e.stopPropagation();if(r.kind==='city'){view.value='city:'+r.city;resetFilters();renderResults(true)}else choose(r,false)};
   markers.push(new lib.Marker({element:el,anchor:'center'}).setLngLat([r.longitude,r.latitude]).addTo(map));
  }
 }
 function renderResults(recenter=false){
  if(!permitted())return;
  const rows=visible(),mapped=rows.filter(validPoint).length;
  viewNote.textContent=traveler?(city()?'Incontournables et lieux du carnet · '+city()[0]:group()?(routeLine(group(),routes).actual?'Tracé enregistré · lieux à moins de 20 km à vol d’oiseau du tracé.':'Liaison indicative en tirets · lieux proches de cette ligne, pas du réseau routier.'):view.value==='places'?'Lieux personnels enregistrés dans le carnet.':view.value==='day'?'Programme et tracé planifié de la journée sélectionnée.':'Pancartes des villes · ouvre une ville pour découvrir ses lieux.'):'';
  info.textContent=rows.length+' résultat(s) · '+mapped+' sur la carte · '+(rows.length-mapped)+' sans coordonnées';
  const keep=rows.find(r=>recordKey(r)===selected);
  if(keep)choose(keep,false);else{selected=null;detail.replaceChildren()}
  list.replaceChildren();
  if(!rows.length)list.append(create('p','hint',traveler?'Aucun résultat. Ajoute des lieux dans le carnet ou modifie les filtres.':'Aucune destination correspondante.'));
  for(const r of rows){
   const b=create('button','map-result');b.type='button';
   b.append(create('span','map-result-symbol',glyph(r)),create('span','map-result-name',r.name),create('small','',kindLabel(r)+' · '+[r.city,r.state].filter(Boolean).join(', ')+(r.favorite==='oui'?' · ♥':'')+(validPoint(r)?r.approximate?' · approximatif':'':' · sans GPS')));
   b.onclick=()=>choose(r);list.append(b);
  }
  drawDay();drawLines();drawMarkers(rows);if(recenter)fit();
 }
 function updateWriteControls(){add.disabled=!traveler||!plan||saving;place.disabled=add.disabled||!ready;refresh.disabled=reading||saving||placing||!!editor}
 function setPlacing(on){if(on)clearMeasure();placing=on;placementStatus.textContent=on?'Clique sur la carte pour choisir les coordonnées. Échap pour annuler le placement.':'';on?canvas.classList.add('is-placing'):canvas.classList.remove('is-placing');updateWriteControls()}
 function removeDraft(){if(draftMarker){draftMarker.remove();draftMarker=null}}
 function cancelEdit(){if(saving)return;setPlacing(false);removeDraft();editor=null;editRecord=null;editBox.replaceChildren();updateWriteControls()}
 function setDraft(lat,lng){
  if(!editor||!permitted())return;
  editor.setPosition(lat,lng);removeDraft();
  if(map&&ready){const el=create('span','map-draft-marker','+');el.title='Position provisoire — glisser pour ajuster';draftMarker=new lib.Marker({element:el,draggable:true,anchor:'center'}).setLngLat([lng,lat]).addTo(map);
   draftMarker.on('dragend',()=>{if(!permitted()||!editor||!draftMarker)return;const point=draftMarker.getLngLat();const p=coords(point);if(p)editor.setPosition(p.latitude,p.longitude)})}
 }
 function coords(lngLat){if(!lngLat||!Number.isFinite(lngLat.lat)||!Number.isFinite(lngLat.lng)||Math.abs(lngLat.lat)>85.051129)return null;return {latitude:Number(lngLat.lat.toFixed(6)),longitude:Number((((lngLat.lng+180)%360+360)%360-180).toFixed(6))}}
 function beginEdit(r,position=null){
  clearMeasure();if(!traveler||!permitted()||!plan||saving)return;
  if(editor&&!confirm('Abandonner la fiche en cours ?'))return;
  cancelEdit();editRecord=r?.id||null;
  // Ne transmettre au formulaire que la fiche persistée (pas kind/events).
  const original=editRecord?plan.places.find(p=>p.id===editRecord):null;
  if(editRecord&&!original)return;
  editor=renderPOIEditor(editBox,original||position||{},async (value,msg)=>{
   if(!permitted()||!plan||saving)return;
   saving=true;updateWriteControls();msg.textContent='Enregistrement…';
   try{const doc=structuredClone(plan);
    if(editRecord)doc.places=doc.places.map(p=>p.id===editRecord?value:p);else doc.places.push(value);
    const response=await savePlan(normalizePlan(doc),revision);
    if(!permitted())return;
    plan=response.document;revision=response.revision;records=makeRecords(plan,true);
    saving=false;cancelEdit();const savedKey='place:'+value.id;selected=savedKey;if(!visible().some(r=>recordKey(r)===savedKey)){view.value='places';resetFilters()}renderResults(false);
    placementStatus.textContent='Lieu enregistré · révision '+revision+(visible().some(r=>recordKey(r)===savedKey)?'':' · Le lieu peut être masqué par les filtres.');
   }catch(e){if(permitted())msg.textContent=planError(e)}
   finally{saving=false;if(permitted())updateWriteControls()}
  },cancelEdit,()=>{if(ready&&!saving)setPlacing(true);else placementStatus.textContent='Carte indisponible : saisis les coordonnées manuellement.'});
  const p=position||original;if(p&&validPoint(p))setDraft(p.latitude,p.longitude);
  updateWriteControls();editBox.scrollIntoView?.({block:'nearest'});
 }
 async function addGuide(r){
  if(!traveler||!permitted()||!plan||saving||editor||placing)return;
  const item=GUIDE.find(g=>g.id===r.id);if(!item||plan.places.some(p=>samePlace(p,item)))return;
  saving=true;updateWriteControls();
  try{const doc=structuredClone(plan);doc.places.push(item);const response=await savePlan(normalizePlan(doc),revision);if(!permitted())return;plan=response.document;revision=response.revision;records=makeRecords(plan,true);selected='place:'+item.id;renderResults();placementStatus.textContent='Incontournable ajouté au carnet.';}catch(e){if(permitted())placementStatus.textContent=planError(e)}finally{saving=false;if(permitted())updateWriteControls()}
 }
 async function deletePlace(r){
  if(!traveler||!permitted()||!plan||saving||editor||placing)return;
  if(plan.events.some(e=>e.place_id===r.id)){placementStatus.textContent='Suppression refusée : ce lieu est lié à une activité. Retire d’abord le lien dans le planning.';return}
  if(!confirm('Supprimer définitivement « '+r.name+' » du carnet partagé ?'))return;
  saving=true;updateWriteControls();
  try{const doc=structuredClone(plan);doc.places=doc.places.filter(p=>p.id!==r.id);
   const response=await savePlan(normalizePlan(doc),revision);if(!permitted())return;
   plan=response.document;revision=response.revision;records=makeRecords(plan,true);selected=null;renderResults(false);placementStatus.textContent='Lieu supprimé.';
  }catch(e){if(permitted())placementStatus.textContent=planError(e)}
  finally{saving=false;if(permitted())updateWriteControls()}
 }
 async function readPlan(){
  if(!traveler||!permitted()||reading||saving||editor||placing)return;
  const stamp=++loadEpoch;reading=true;
  refresh.disabled=true;records=[];routes=[];plan=null;revision=null;selected=null;updateWriteControls();refresh.disabled=true;renderResults();info.textContent='Chargement du carnet privé…';
  try{
   const response=await loadPlan();if(!permitted()||stamp!==loadEpoch)return;
   plan=response.document;revision=response.revision;records=makeRecords(plan,true);
   try{const result=await Auth.rpc('loulous_routes_get');if(!permitted()||stamp!==loadEpoch)return;routes=normalizeRoutes(result.document).routes;}catch{routes=[];}
   const previous=stage.value;stage.replaceChildren();
   for(const [id,name] of [['','Toutes'],...plan.stages.map(s=>[s.id,s.name])]){const opt=create('option','',name);opt.value=id;stage.append(opt)}
   stage.value=plan.stages.some(s=>s.id===previous)?previous:'';
   renderResults(true);
  }catch(e){if(permitted()&&stamp===loadEpoch){records=[];renderResults();info.textContent='Carnet non chargé : '+planError(e)}}
  finally{if(permitted()&&stamp===loadEpoch){reading=false;updateWriteControls()}}
 }
 async function refreshShared(){
  if(!permitted())return;const stamp=++shareStamp;
  shared=[];publicVisits=[];sharedBox.replaceChildren();if(!traveler)renderResults();
  try{const data=await readShared();if(!permitted()||stamp!==shareStamp)return;
   if(!traveler&&!data.paused){try{const visits=await Auth.rpc('loulous_guide_visits',{p_action:'list'});if(!permitted()||stamp!==shareStamp)return;publicVisits=Array.isArray(visits)?visits:[]}catch{publicVisits=[]}}
   else publicVisits=[];
   shared=sharedRecords(data);drawShared(sharedBox,data);if(!traveler)renderResults(false);
  }catch{if(permitted()&&stamp===shareStamp)sharedBox.append(create('p','hint','Annonces de progression indisponibles.'));}
 }
 function onVisibility(){if(!document.hidden)void refreshShared();}
 function removeMap(){gallery?.detach();clearTimeout(timeout);timeout=null;clearMeasure();removeDraft();setPlacing(false);removeMarkers();if(map){map.remove();map=null}ready=false;canvas.replaceChildren();updateWriteControls()}
 function fail(message){removeMap();status.textContent=message+' La liste des lieux reste disponible.';retry.hidden=false;fitBtn.disabled=true}
 async function startEngine(){
  if(!permitted())return;
  const stamp=++engineEpoch;removeMap();retry.hidden=true;fitBtn.disabled=true;status.textContent='Chargement du moteur MapLibre et du fond cartographique…';
  try{
   lib=await engine();if(!permitted()||stamp!==engineEpoch)return;
   const candidate=new lib.Map({container:canvas,style:mapStyle(prefs.style),center:[-119,39],zoom:4,maxPitch:60,dragRotate:prefs.rotation,pitchWithRotate:prefs.rotation,attributionControl:true});
   map=candidate;
   function current(){return permitted()&&stamp===engineEpoch&&map===candidate}
   candidate.addControl(new lib.NavigationControl({visualizePitch:true,showCompass:prefs.rotation}),'top-right');
   candidate.addControl(new lib.ScaleControl({unit:'metric'}),'bottom-left');
   if(!prefs.rotation){candidate.touchZoomRotate.disableRotation();candidate.touchPitch?.disable();candidate.keyboard?.disableRotation?.()}
   timeout=setTimeout(()=>{if(current()&&!ready)fail('Le fond cartographique n’a pas répondu.')},25000);
   candidate.on('load',()=>{if(!current())return;clearTimeout(timeout);ready=true;fitBtn.disabled=false;status.textContent='Carte disponible · '+styles[prefs.style].provider;retry.hidden=true;updateWriteControls();renderResults(true);gallery?.attach(map,lib)});
   candidate.on('click',e=>{if(!current()||!ready)return;if(measureMode){const p=mapPoint(e.lngLat);if(p)addMeasure(p);return;}if(!placing||!traveler||saving)return;const p=coords(e.lngLat);if(!p)return;setPlacing(false);if(editor)setDraft(p.latitude,p.longitude);else beginEdit(null,p)});
   candidate.on('error',()=>{if(!current())return;status.textContent='Certaines ressources cartographiques sont indisponibles. Réessaie si le fond ne s’affiche pas.';retry.hidden=false});
   candidate.on('style.load',()=>{if(!current()||!ready)return;clearTimeout(timeout);status.textContent='Carte disponible · '+styles[prefs.style].provider;retry.hidden=true;drawLines()});
  }catch{if(permitted()&&stamp===engineEpoch)fail('Moteur cartographique indisponible (installation, réseau ou WebGL).')}
 }
 styleControl.onchange=()=>{
  const previous=prefs.style;prefs={...prefs,style:styleControl.value};
  if(!Object.hasOwn(styles,prefs.style))prefs.style='topographic';
  styleText();prefStatus.textContent=savePrefs(uid,prefs)?'Fond mémorisé sur cet appareil.':'Préférence non enregistrée.';
  if(map&&ready&&previous!==prefs.style){
   status.textContent='Changement de fond…';retry.hidden=false;
   try{map.setStyle(mapStyle(prefs.style));clearTimeout(timeout);timeout=setTimeout(()=>{if(permitted()){status.textContent='Fond non confirmé. Tu peux relancer la carte.';retry.hidden=false}},25000)}catch{fail('Changement de fond impossible.')}
  }else if(!ready)void startEngine();
 };
 size.onchange=()=>{prefs={...prefs,markerSize:size.value};prefStatus.textContent=savePrefs(uid,prefs)?'Taille mémorisée.':'Préférence non enregistrée.';renderResults()};
 search.oninput=()=>renderResults();
 for(const x of [kind,cat,prio,statusFilter,visitStatus,fav,stage])x.onchange=()=>renderResults(true);day.onchange=()=>{dayRouteId='';renderResults(true)};
 function resetFilters(){for(const x of [search,kind,cat,prio,statusFilter,visitStatus,fav,day,stage])x.value='';updateView()}
 view.onchange=()=>{clearMeasure();dayRouteId='';resetFilters();renderResults(true)};
 disposeCurrent=()=>{closed=true;window.removeEventListener('online',showConnection);window.removeEventListener('offline',showConnection);shareStamp++;globalThis.clearInterval?.(shareTimer);document.removeEventListener('visibilitychange',onVisibility);loadEpoch++;engineEpoch++;document.removeEventListener('keydown',onKey);if(expanded){document.body.classList.remove('map-expanded');shell.classList.remove('is-expanded')}removeMap();records=[];plan=null;revision=null;selected=null;editor=null;editRecord=null;editBox.replaceChildren();detail.replaceChildren();list.replaceChildren()};
 if(traveler)void readPlan();else{records=makeRecords(null,false);renderResults()}
 void refreshShared();shareTimer=setInterval(()=>{if(!document.hidden)void refreshShared()},60000);document.addEventListener('visibilitychange',onVisibility);
 void startEngine();
}
