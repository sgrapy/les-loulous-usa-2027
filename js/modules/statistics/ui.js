import {renderStatsTransfer,disposeStatsTransfer} from '../stats-transfer/ui.js?v=0.8.26';
import {renderDashboard} from '../dashboard/ui.js?v=0.8.26';
import {renderReports} from '../reports/ui.js?v=0.8.26';
import {renderFamily} from '../family/ui.js?v=0.8.26';
import {renderTransport} from '../transport/ui.js?v=0.8.26';
import {renderImports} from './import-ui.js?v=0.8.26';
import {normalizeAccess,can,sourceError} from './daily-model.js?v=0.8.26';
import {manualDistances,manualDurations} from './daily-model.js?v=0.8.26';
import {renderDaily} from './daily-ui.js?v=0.8.26';
import {CONFIG} from '../../config.js?v=0.8.26';
import {create} from '../../utils/dom.js?v=0.8.26';
import {selectField,button} from '../../components/account-ui.js?v=0.8.26';
import {profile} from '../../core/session.js?v=0.8.26';
import {loadPlan} from '../../services/plan.js?v=0.8.26';
import {Auth} from '../../services/auth.js?v=0.8.26';
import {normalize,MODES} from '../trips/model.js?v=0.8.26';
import {buildStats,defaultSelections,datesFor,initialPeriod,periods,distanceLabel,timeLabel} from './model.js?v=0.8.26';
let generation=0,chart=null,loadingChart=null,rightsTimer=null,activeDashboard=null;
export function disposeStats(){generation++;disposeStatsTransfer();activeDashboard?.dispose();activeDashboard=null;chart?.destroy();chart=null;if(rightsTimer!==null){globalThis.clearInterval?.(rightsTimer);rightsTimer=null}}
const allowed=()=>profile?.active&&['administrator','super_admin'].includes(profile.role);
const count=v=>v===null?'—':String(v);
const sources={ors:'Calcul ORS',imported:'Tracé importé',direct:'Vol d’oiseau'};
const short=d=>d.slice(8)+' juillet';
function loadChart(){
 if(typeof globalThis.Chart==='function')return Promise.resolve(globalThis.Chart);
 if(!loadingChart)loadingChart=new Promise(resolve=>{
  const script=document.createElement('script');script.src=new URL('../../../assets/vendor/chartjs/chart.umd.js',import.meta.url).href+'?v='+CONFIG.version;
  script.onload=()=>resolve(globalThis.Chart||null);script.onerror=()=>resolve(null);document.head.append(script);
 });
 return loadingChart;
}
function metric(label,value,detail){const c=create('div','statistics-metric');c.append(create('h3','',label),create('strong','',value),create('p','hint',detail));return c}
function table(headers,rows){const wrap=create('div','statistics-scroll'),t=create('table','statistics-table'),head=create('thead'),hr=create('tr'),body=create('tbody');
 for(const h of headers){const th=create('th','',h);th.scope='col';hr.append(th)}head.append(hr);
 for(const values of rows){const tr=create('tr');for(const v of values)tr.append(create('td','',String(v)));body.append(tr)}t.append(head,body);wrap.append(t);return wrap}
export async function renderStatistics(box,{space,disabled=[],notice='',dailySelection=null}={}){
 const run=++generation,uid=profile?.id;
 const root=create('section','statistics-root');
 root.append(create('h2','','Statistiques du voyage'));box.append(root);
 const live=()=>generation===run&&root.isConnected&&profile?.active&&profile.id===uid;
 const status=create('p','form-message','Chargement des autorisations…');status.setAttribute('role','status');root.append(status);
 let access,rows;
 try{access=normalizeAccess(await Auth.rpc('loulous_stats_access'));if(!live())return;rows=await Auth.rpc('loulous_stats_read');if(!Array.isArray(rows))throw Error('Réponse invalide');}
 catch(e){if(live())status.textContent=sourceError(e);return}if(!live())return;
 const refresh=(message='',selected=null)=>{if(live()){disposeStats();box.replaceChildren();return renderStatistics(box,{space,disabled,notice:message,dailySelection:selected})}};
 status.textContent=notice;
 // Les autorisations sont revérifiées côté serveur à chaque appel ; rafraîchir également l'écran ouvert.
 let checking=false,reloadFamily=null,reloadReports=null;
 rightsTimer=setInterval(async()=>{if(!live()||checking)return;checking=true;
  try{const latest=normalizeAccess(await Auth.rpc('loulous_stats_access'));if(live()&&JSON.stringify(latest)!==JSON.stringify(access))void refresh('Les autorisations ont changé.');else if(live())await Promise.all([reloadFamily?.(),reloadReports?.(),activeDashboard?.reload()]);}
  catch{if(live()){disposeStats();box.replaceChildren(create('p','form-message','Autorisations non vérifiables. Rouvre Statistiques pour réessayer.'));}}
  finally{checking=false;}
 },30000);
 root.append(button('Actualiser les données et droits',()=>refresh(),'btn outline'));
 renderStatsTransfer(root,access,live,uid,profile.role);
 const generalSources=space==='traveler'&&allowed()&&can(access,'general','read');
 const fetchPlan=()=>generalSources&&!disabled.includes('planning')?loadPlan():Promise.resolve(null);
 const fetchRoutes=()=>generalSources&&!disabled.includes('trips')?Auth.rpc('loulous_routes_get').then(r=>({...r,document:normalize(r.document)})):Promise.resolve(null);
 const sourceResults=Promise.allSettled([Promise.resolve().then(fetchPlan),Promise.resolve().then(fetchRoutes)]);
 const dashboardSources=sourceResults.then(([p,r])=>({plan:p.status==='fulfilled'?p.value?.document??null:null,routes:r.status==='fulfilled'?r.value?.document.routes??null:null}));
 if(space==='traveler'&&allowed())activeDashboard=renderDashboard(root,{access,rows,live,uid,role:profile.role,sourcePromise:dashboardSources,loadChart});
 renderDaily(root,access,rows,live,refresh,dailySelection);
 renderImports(root,access,rows,live,refresh);
 reloadFamily=renderFamily(root,access,rows,live,profile.role);
 void renderTransport(root,access,live,refresh,rows);
 reloadReports=renderReports(root,access,rows,live,profile.role,disabled);
 if(space!=='traveler'||!allowed()||!can(access,'general','read')){
  root.append(create('p','hint',space==='visitor'?'Aucune statistique partagée dans les relevés privés au-delà des droits explicitement accordés. Les indicateurs publiés sont affichés séparément.':'Statistiques générales non autorisées pour ce compte.'));return;
 }
 const note=create('p','hint','Préparation · sources planning et itinéraires enregistrés. Distance réalisée : relevés communs validés, sans doublon avec les relevés personnels.');
 const controls=create('div','statistics-controls'),content=create('div','statistics-content');root.append(note,controls,content);
 const sourceStatus=create('p','form-message','Chargement des sources…');root.append(sourceStatus);
 const [p,r]=await sourceResults;
 if(!live())return;
 const plan=p.status==='fulfilled'?p.value?.document??null:null,routes=r.status==='fulfilled'?r.value?.document.routes??null:null;
 const stamp=v=>typeof v?.updated_at==='string'&&!Number.isNaN(Date.parse(v.updated_at))?' (mis à jour le '+new Date(v.updated_at).toLocaleDateString('fr-FR')+')':'';
 const sourceText=(data,result,key)=>data!==null?'Disponible'+stamp(result.value):disabled.includes(key)?'Module désactivé':'Indisponible';
 sourceStatus.textContent='Planning : '+sourceText(plan,p,'planning')+' · Itinéraires : '+sourceText(routes,r,'trips')+'.';
 
 let period=initialPeriod(),mode='all',unit='both',drawRun=0;
 const selection=defaultSelections(routes);
 const key='loulous-stats-units:'+uid;try{const saved=localStorage.getItem(key);if(['both','km','mi'].includes(saved))unit=saved}catch{}
 const [lp,cp]=selectField('Période',periods,period),[lm,cm]=selectField('Transport',[['all','Tous'],...Object.entries(MODES)],mode),[lu,cu]=selectField('Unités',[['both','Kilomètres et miles'],['km','Kilomètres'],['mi','Miles']],unit);
 controls.append(lp,lm,lu);cp.onchange=()=>{period=cp.value;draw()};cm.onchange=()=>{mode=cm.value;draw()};cu.onchange=()=>{unit=cu.value;try{localStorage.setItem(key,unit)}catch{}draw()};
 function draw(){
  if(!live())return;const revision=++drawRun;chart?.destroy();chart=null;content.replaceChildren();
  const s=buildStats({plan,routes,selection,dates:datesFor(period),mode});
  const actual=manualDistances(rows,s.days.map(d=>d.date),mode),actualTime=manualDurations(rows,s.days.map(d=>d.date),mode);
  const grid=create('div','statistics-grid');grid.append(
   metric('Distances de référence',distanceLabel(s.meters,unit),s.knownDays+' / '+s.days.length+' jours avec trajet calculé ou importé'),
   metric('Distance réalisée',distanceLabel(actual.total,unit),actual.days+' jour(s) de relevés validés · partiel si des valeurs manquent'),
   metric('Durée de déplacement prévue',timeLabel(s.seconds),s.knownDurations+' jour(s) avec durée connue'),
   metric('Durée de déplacement réalisée',timeLabel(actualTime.total),actualTime.days+' jour(s) avec durées validées · couverture partielle possible'),
   metric('Programme déclaré réalisé',count(s.done)+' / '+count(s.planned),'Activités non annulées, tous transports'),
   metric('Distance indicative',distanceLabel(s.direct,unit),'À vol d’oiseau, exclue du total de référence'),
   metric('Activités annulées',count(s.cancelled),'État enregistré dans le planning'));
  content.append(grid);
  if(s.unresolved)content.append(create('p','statistics-warning',s.unresolved+' journée(s) avec plusieurs trajets : choisis une référence pour ne pas additionner des variantes.'));
  const variants=create('details','account-panel');variants.append(create('summary','','Choisir les itinéraires de référence'));
  for(const d of s.days.filter(d=>d.choices.length)){const [l,c]=selectField(short(d.date),[['','Ne pas comptabiliser'],...d.choices.map(r=>[r.id,r.name+' · '+MODES[r.mode]+(r.result?' · '+distanceLabel(r.result.distance_m,unit):' · non calculé')])],selection.get(d.date)||'');c.onchange=()=>{selection.set(d.date,c.value);activeDashboard?.setSelection(new Map(selection));draw();const detail=content.querySelector?.('details');if(detail)detail.open=true};variants.append(l)}
  if(!s.days.some(d=>d.choices.length))variants.append(create('p','hint','Aucun itinéraire enregistré pour cette période.'));
  content.append(variants);
  const panel=create('div','account-panel statistics-chart');panel.append(create('h3','','Distances prévues et réalisées par journée'));
  const known=s.days.filter(d=>d.meters!==null||actual.byDay.has(d.date));
  if(!known.length)panel.append(create('p','hint','Aucune distance de référence disponible pour cette sélection.'));
  else{
   const bars=create('div','statistics-bars'),max=Math.max(1,...known.map(d=>Math.max(d.meters??0,actual.byDay.get(d.date)??0)));
   for(const d of known){const line=create('div','statistics-bar-row'),track=create('div','statistics-track'),bar=create('span','statistics-bar');bar.style.width=(100*(d.meters??0)/max)+'%';const actualBar=create('span','statistics-bar statistics-actual-bar');actualBar.style.width=(100*(actual.byDay.get(d.date)??0)/max)+'%';track.append(bar,actualBar);track.classList.add('statistics-double-track');line.append(create('span','',short(d.date)),track,create('span','','Prévu : '+distanceLabel(d.meters,unit)+' · Réalisé : '+distanceLabel(actual.byDay.get(d.date)??null,unit)));bars.append(line)}
   panel.append(bars);
   if(document.head&&typeof document.createElement('canvas').getContext==='function')void loadChart().then(Chart=>{if(!Chart||!live()||revision!==drawRun)return;const canvas=create('canvas','statistics-canvas');canvas.setAttribute('aria-label','Distances prévues et réalisées par journée ; tableau détaillé ci-dessous');canvas.setAttribute('role','img');panel.append(canvas);
    try{const div=unit==='mi'?1609.344:1000;const theme=getComputedStyle(root);chart=new Chart(canvas,{type:'bar',data:{labels:s.days.map(d=>short(d.date)),datasets:[{label:unit==='mi'?'Miles prévus':'Kilomètres prévus',data:s.days.map(d=>d.meters===null?null:d.meters/div),backgroundColor:theme.getPropertyValue('--accent').trim()},{label:unit==='mi'?'Miles réalisés':'Kilomètres réalisés',data:s.days.map(d=>actual.byDay.has(d.date)?actual.byDay.get(d.date)/div:null),backgroundColor:theme.getPropertyValue('--brand').trim()}]},options:{responsive:true,animation:false,scales:{x:{ticks:{color:theme.getPropertyValue('--ink').trim()}},y:{beginAtZero:true,ticks:{color:theme.getPropertyValue('--ink').trim()}}},plugins:{legend:{display:true}}}});bars.hidden=true}catch{canvas.remove()}
   });
  }
  content.append(panel);
  const breakdown=create('div','account-panel');breakdown.append(create('h3','','Par moyen de transport'),table(['Transport','Distance prévue','Durée connue'],Object.entries(s.modes).map(([m,v])=>[MODES[m],distanceLabel(v.meters,unit),timeLabel(v.seconds)+(v.knownDurations<v.days?' (partielle)':'')])));content.append(breakdown);
  const daily=create('div','account-panel');daily.append(create('h3','','Détail journalier'),create('p','hint','— = information absente ou non sélectionnée. Les activités restent globales, même si un transport est filtré.'),table(['Date','Source itinéraire','Distance prévue','Durée prévue','Distance réalisée','Durée réalisée','Activités faites / prévues'],s.days.map(d=>[short(d.date),d.result?sources[d.result.source]:'—',distanceLabel(d.meters,unit),timeLabel(d.seconds),distanceLabel(actual.byDay.get(d.date)??null,unit),timeLabel(actualTime.byDay.get(d.date)??null),count(d.done)+' / '+count(d.planned)])));content.append(daily);
 }
 draw();
}
