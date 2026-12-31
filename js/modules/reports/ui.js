import {Auth} from '../../services/auth.js?v=0.8.23';
import {create} from '../../utils/dom.js?v=0.8.23';
import {field,selectField,button} from '../../components/account-ui.js?v=0.8.23';
import {DAYS} from '../preparation/model.js?v=0.8.23';
import {can,sourceError} from '../statistics/daily-model.js?v=0.8.23';
import {periods,datesFor,distanceLabel,timeLabel} from '../statistics/model.js?v=0.8.23';
import {loadPlan} from '../../services/plan.js?v=0.8.23';
import {normalize} from '../trips/model.js?v=0.8.23';
import {METRICS,format} from '../family/model.js?v=0.8.23';
import {MOODS,TEXTS,parseReport,localDay,suggestReport,summary,sumField,records,recordSeries} from './model.js?v=0.8.23';
const metric=(label,value,detail)=>{const a=create('div','statistics-metric');a.append(create('h3','',label),create('strong','',value),create('p','hint',detail));return a};
const labelDay=d=>d.slice(8)+' juillet';
const money=v=>v===null?'—':new Intl.NumberFormat('fr-FR',{style:'currency',currency:'USD'}).format(v);
const table=(heads,rows)=>{const wrap=create('div','statistics-scroll'),t=create('table','statistics-table'),h=create('thead'),hr=create('tr'),b=create('tbody');for(const x of heads){const th=create('th','',x);th.scope='col';hr.append(th)}h.append(hr);for(const row of rows){const tr=create('tr');for(const x of row)tr.append(create('td','',String(x)));b.append(tr)}t.append(h,b);wrap.append(t);return wrap};
function showText(node,p){for(const [key,label] of [['summary','Résumé'],['favorite','Moment préféré'],['anecdote','Anecdote'],['weather','Météo déclarée']])if(p[key])node.append(create('h4','',label),create('p','report-text',p[key]));if(p.mood)node.append(create('p','','Humeur : '+MOODS[p.mood]));if(p.rating!==undefined)node.append(create('p','','Note : '+p.rating+'/5'));if(p.temp_min_c!==undefined||p.temp_max_c!==undefined)node.append(create('p','','Températures déclarées : '+format(p.temp_min_c)+' / '+format(p.temp_max_c)+' °C'));}
export function renderReports(root,access,rows,live,role,disabled=[]){
 if(!['administrator','super_admin'].includes(role))return null;
 const reportAccess=can(access,'reports','read')&&!disabled.includes('reports'),recordAccess=can(access,'records','read');
 if(!reportAccess&&!recordAccess)return null;
 const section=create('details','account-panel reports-root');section.append(create('summary','','Bilans journaliers et records'));root.append(section);
 const status=create('p','form-message','Chargement des bilans…');status.setAttribute('role','status');section.append(status);
 const [ld,cd]=selectField('Journée du bilan',DAYS.map(d=>[d,labelDay(d)]),DAYS.includes(localDay())?localDay():DAYS[1]);
 const [lp,cp]=selectField('Synthèse de période',[['all','Voyage complet'],...periods.filter(([k])=>k.startsWith('week'))],'all');
 const form=create('div','reports-editor'),preview=create('div','reports-preview'),period=create('div','reports-period'),recordBox=create('div','reports-records');
 if(reportAccess)section.append(ld,form,preview,lp,period);if(recordAccess)section.append(recordBox);
 let reports=[],plan=null,routes=null,expenses=[],family=[],busy=false,stamp=0,loaded=false,fetching=false;let date=cd.value;
 const liveDates=()=>datesFor(cp.value);
 function drawSources(node,dates){
  const s=summary({rows,access,dates,plan,routes,expenses});
  const grid=create('div','statistics-grid');
  if(can(access,'general','read')){
   if(plan&&dates.length===1){const cities=[...new Set(plan.stages.filter(x=>x.start_date<=dates[0]&&x.end_date>=dates[0]).map(x=>[x.city,x.state].filter(Boolean).join(', ')).filter(Boolean))];if(cities.length)node.append(create('p','hint','Étape(s) du planning : '+cities.join(' · ')));}
   grid.append(metric('Distance prévue',distanceLabel(s.planned?.meters??null),s.planned?.knownDays+' jour(s) de référence · variantes non choisies exclues'),
   metric('Distance commune réelle',distanceLabel(s.dist.total),s.dist.days+' jour(s) validés · partiel si des valeurs manquent'),
   metric('Temps de déplacement réel',timeLabel(s.dur.total),s.dur.days+' jour(s) validés'),
   metric('Activités faites / prévues',format(s.planned?.done??null)+' / '+format(s.planned?.planned??null),'Activités non annulées · '+format(s.planned?.cancelled??null)+' annulée(s)'));
   for(const [k,l] of [['drive_min','Conduite'],['visit_min','Visites'],['break_min','Pauses']]){const v=sumField(s.general,k);grid.append(metric(l,timeLabel(v.value===null?null:v.value*60),v.days+' jour(s) renseignés'))}
  }
  if(can(access,'personal','read'))for(const k of ['steps','walk_km','walk_min','photos','videos','visits','favorites','challenges']){const v=sumField(s.personal,k);grid.append(metric(METRICS[k],format(v.value),v.days+' jour(s) personnels renseignés'))}
  if(can(access,'finance','read'))grid.append(metric('Carburant · dépenses détaillées',money(s.ledgerFuel),'Registre transport, non additionné aux anciens relevés'),metric('Carburant · anciens relevés',money(s.dailyFinance?.value??null),'Relevés quotidiens validés, comptabilité séparée'));
  if(grid.children.length)node.append(grid);else node.append(create('p','hint','Aucune source statistique autorisée.'));
  if(dates.length===1&&s.details){const detail=create('details','account-panel');detail.append(create('summary','','Programme du jour : prévu et réalisé'));for(const e of s.details){detail.append(create('p','',e.title+' · '+({fait:'Fait',annule:'Annulé',prevu:'Prévu',a_confirmer:'À confirmer'}[e.status]||e.status)))}if(!s.details.length)detail.append(create('p','hint','Aucune activité enregistrée.'));node.append(detail)}
  if(can(access,'family','read')&&family.length){const selected=family.filter(r=>dates.includes(r.day));if(selected.length){const out=create('details','account-panel');out.append(create('summary','','Relevés familiaux partagés'),table(['Voyageur','Date','Indicateurs autorisés'],selected.map(r=>[r.name,r.day,Object.entries(r.values).map(([k,v])=>METRICS[k]+' : '+format(v)).join(' · ')])));node.append(out)}}
  const missing=[];if(can(access,'general','read')&&s.dist.total===null)missing.push('distance commune réelle');if(can(access,'general','read')&&s.dur.total===null)missing.push('durée réelle');if(can(access,'personal','read')&&!s.personal.length)missing.push('activité personnelle');if(missing.length)node.append(create('p','hint','À compléter : '+missing.join(', ')+'.'));
 }
 let draftInputs=null;
 function drawPreview(){
  preview.replaceChildren();if(!reportAccess||!loaded)return;
  preview.append(create('h3','','Aperçu du bilan · '+labelDay(date)),create('p','hint','Aperçu privé. Les chiffres sont recalculés d’après les droits et sources actuels ; aucune copie de statistiques ou GPS n’est stockée dans le bilan.'));
  if(draftInputs){try{const p=parseReport(Object.fromEntries(Object.entries(draftInputs).map(([k,c])=>[k,c.value])));preview.append(create('h4','',p.title));showText(preview,p)}catch(e){preview.append(create('p','hint',e.message))}}
  drawSources(preview,[date]);
 }
 function drawPeriod(){
  period.replaceChildren();if(!reportAccess||!loaded)return;
  const dates=liveDates(),valid=reports.filter(r=>r.validated&&!r.deleted&&dates.includes(r.day));
  period.append(create('h3','','Synthèse hebdomadaire / finale'),create('p','hint',valid.length+'/'+dates.length+' bilans personnels validés. Synthèse dynamique, pas un article publié.'));
  drawSources(period,dates);
  for(const r of valid){const d=create('details','account-panel');d.append(create('summary','',labelDay(r.day)+' · '+r.payload.title));showText(d,r.payload);period.append(d)}
 }
 function drawRecords(){
  recordBox.replaceChildren();if(!recordAccess||!loaded)return;
  recordBox.append(create('h3','','Records du voyage'),create('p','hint','Records calculés sur les valeurs validées disponibles. Une égalité ne bat pas le record ; corrections et retraits sont pris en compte.'));
  const list=records({rows,access,reports,plan});
  for(const r of list){const d=create('div','report-record');d.append(create('strong','',r.label+' : '+format(r.best.value)),create('p','hint',labelDay(r.best.day)+(plan&&can(access,'general','read')?(' · '+([...new Set(plan.stages.filter(x=>x.start_date<=r.best.day&&x.end_date>=r.best.day).map(x=>x.city).filter(Boolean))].join(' / ')||'Lieu non renseigné')):'')+(r.ties.length>1?' · Ex æquo : '+r.ties.map(labelDay).join(', '):'')+(r.previous?' · Ancien record : '+format(r.previous.value)+' le '+labelDay(r.previous.day):' · Premier relevé connu')));const h=create('details');h.append(create('summary','','Progression du record'));for(const item of r.changes)h.append(create('p','',labelDay(item.day)+' : '+format(item.value)));d.append(h);recordBox.append(d)}
  if(!list.length)recordBox.append(create('p','hint','Aucun record calculable.'));
  if(can(access,'family','read')){
   const groups=new Map();for(const r of family.filter(r=>r.ranking)){const p=groups.get(r.member)||{name:r.name,rows:[]};p.rows.push(r);groups.set(r.member,p)}
   if(groups.size){const d=create('details','account-panel');d.append(create('summary','','Records des voyageurs volontaires'));for(const g of groups.values())for(const k of ['steps','walk_km','photos','visits','altitude_max_m']){const r=recordSeries(g.rows.map(x=>({day:x.day,value:x.values[k]})));if(r.best)d.append(create('p','',g.name+' · '+METRICS[k]+' : '+format(r.best.value)+' le '+labelDay(r.best.day)))}recordBox.append(d)}
  }
 }
 function drawEditor(){
  form.replaceChildren();draftInputs=null;stamp++;if(!reportAccess||!loaded)return;
  const old=reports.find(r=>r.day===date),exists=old&&!old.deleted,base=exists?old.payload:{};
  const writable=can(access,'reports',exists?'update':'create');
  form.append(create('p','hint',exists?(old.validated?'Validé · privé':'Brouillon privé')+' · révision '+old.revision:'Aucun bilan enregistré · nouveau brouillon'));
  const inputs={},grid=create('div','report-fields');
  for(const [key,label] of [['title','Titre'],['summary','Résumé de la journée'],['favorite','Moment préféré'],['anecdote','Anecdote familiale'],['weather','Météo observée']]){
   const [l,c]=field(label,key==='title'||key==='weather'?'input':'textarea',{value:base[key]??(key==='title'?'Journée du '+labelDay(date):''),maxLength:TEXTS[key],disabled:!writable});if(c.tagName==='TEXTAREA'||key!=='title'&&key!=='weather')c.rows=3;inputs[key]=c;grid.append(l);
  }
  const [lm,cm]=selectField('Humeur',[['','Non renseignée'],...Object.entries(MOODS)],base.mood||'');cm.disabled=!writable;inputs.mood=cm;grid.append(lm);
  for(const [k,l,min,max,step] of [['rating','Note sur 5',1,5,1],['temp_min_c','Température minimale (°C)',-60,65,.1],['temp_max_c','Température maximale (°C)',-60,65,.1]]){
   const [lab,c]=field(l,'input',{type:'number',min:String(min),max:String(max),step:String(step),value:base[k]??'',disabled:!writable});inputs[k]=c;grid.append(lab);
  }
  draftInputs=inputs;form.append(grid);
  const actions=create('div','statistics-controls'),history=create('div','report-history');form.append(actions,history);
  async function save(validated,action='save'){
   if(busy||!live())return;let p={};if(action==='save'){try{p=parseReport(Object.fromEntries(Object.entries(inputs).map(([k,c])=>[k,c.value])))}catch(e){status.textContent=e.message;return}}
   if(action==='delete'&&!confirm('Retirer ce bilan ? Ses anciennes versions resteront dans ton historique privé.'))return;
   if(validated&&!confirm('Valider ce bilan privé ? Il ne sera pas publié.'))return;
   busy=true;cd.disabled=true;const run=stamp;for(const b of actions.children)b.disabled=true;
   try{await Auth.rpc('loulous_reports_write',{p_day:date,p_payload:p,p_validated:validated,p_revision:old?.revision||0,p_action:action});const r=await Auth.rpc('loulous_reports_read');if(!live()||run!==stamp)return;if(!Array.isArray(r))throw Error();reports=r;status.textContent=action==='delete'?'Bilan retiré.':validated?'Bilan privé validé.':'Brouillon privé enregistré.';drawEditor();drawPeriod();drawRecords()}
   catch(e){if(live())status.textContent=sourceError(e)}
   finally{busy=false;if(live()){cd.disabled=false;for(const b of actions.children)b.disabled=false}}
  }
  if(writable)actions.append(button('Enregistrer le brouillon',()=>save(false)),button('Valider le bilan privé',()=>save(true),'btn outline'));
  actions.append(button('Prévisualiser le bilan',()=>drawPreview(),'btn outline'));
  if(exists&&can(access,'reports','delete'))actions.append(button('Retirer le bilan',()=>save(false,'delete'),'btn outline'));
  if(old)actions.append(button('Historique du bilan',async()=>{const run=stamp;try{const versions=await Auth.rpc('loulous_reports_history',{p_day:date});if(!live()||run!==stamp)return;history.replaceChildren();for(const v of versions){const d=create('details','account-panel');d.append(create('summary','','Révision '+v.revision+' · '+(v.deleted?'Retirée':v.validated?'Validée':'Brouillon')));if(!v.deleted){d.append(create('h4','',v.payload.title));showText(d,v.payload);if(writable)d.append(button('Reprendre cette version en brouillon',()=>{for(const [k,c] of Object.entries(inputs))c.value=v.payload[k]??'';drawPreview();status.textContent='Version reprise dans le formulaire, à enregistrer.'},'btn outline'))}history.append(d)}}catch(e){if(live()&&run===stamp)status.textContent=sourceError(e)}},'btn outline'));
  drawPreview();
 }
 cd.onchange=()=>{date=cd.value;drawEditor()};cp.onchange=drawPeriod;
 async function reloadSources(){
  if(fetching||!live())return;fetching=true;
  const jobs=[
   can(access,'general','read')&&!disabled.includes('planning')?loadPlan().then(r=>r.document):Promise.resolve(null),
   can(access,'general','read')&&!disabled.includes('trips')?Auth.rpc('loulous_routes_get').then(r=>normalize(r.document).routes):Promise.resolve(null),
   can(access,'finance','read')?Auth.rpc('loulous_transport_read'):Promise.resolve([]),
   can(access,'family','read')?Auth.rpc('loulous_family_read'):Promise.resolve([])
  ];
  try{const [p,r,e,f]=await Promise.allSettled(jobs);if(!live())return;plan=p.status==='fulfilled'?p.value:null;routes=r.status==='fulfilled'?r.value:null;expenses=e.status==='fulfilled'&&Array.isArray(e.value)?e.value:[];family=f.status==='fulfilled'&&Array.isArray(f.value)?f.value:[];drawPreview();drawPeriod();drawRecords()}finally{fetching=false}
 }
 void (async()=>{try{if(reportAccess){reports=await Auth.rpc('loulous_reports_read');if(!Array.isArray(reports))throw Error()}if(!live())return;loaded=true;const suggested=suggestReport(new Date(),reports);status.textContent=suggested&&reportAccess?'Il est 20 h ou plus sur cet appareil : pense à compléter ton bilan.':'Les bilans restent personnels et privés, même après validation.';drawEditor();drawPeriod();drawRecords();await reloadSources()}catch(e){if(live())status.textContent=sourceError(e)}})();
 return reloadSources;
}
