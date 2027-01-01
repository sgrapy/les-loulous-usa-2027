import {Auth} from '../../services/auth.js?v=0.8.32';
import {create} from '../../utils/dom.js?v=0.8.32';
import {field,selectField,button} from '../../components/account-ui.js?v=0.8.32';
import {DAYS} from '../preparation/model.js?v=0.8.32';
import {periods,initialPeriod,defaultSelections} from '../statistics/model.js?v=0.8.32';
import {MODES} from '../trips/model.js?v=0.8.32';
import {can} from '../statistics/daily-model.js?v=0.8.32';
import {INDICATORS,CHART_TYPES,allowedIds,normalizePrefs,readPrefs,savePrefs,locations,filteredDates,chartSeries,cumulative,transportBreakdown,convert,formatValue} from './model.js?v=0.8.32';
const short=d=>d.slice(8)+'/07';
const types={bar:'Histogramme',line:'Courbe',cumulative:'Cumul progressif'};
const table=(heads,rows)=>{const wrap=create('div','statistics-scroll'),t=create('table','statistics-table'),h=create('thead'),hr=create('tr'),b=create('tbody');for(const x of heads){const th=create('th','',x);th.scope='col';hr.append(th)}h.append(hr);for(const row of rows){const tr=create('tr');for(const x of row)tr.append(create('td','',String(x)));b.append(tr)}t.append(h,b);wrap.append(t);return wrap};
function replaceOptions(select,choices,current){select.replaceChildren();for(const [k,v] of choices){const o=create('option','',v);o.value=k;select.append(o)}select.value=choices.some(([k])=>k===current)?current:choices[0][0];}
export function renderDashboard(root,{access,rows,live,uid,role,sourcePromise,loadChart}){
 if(!['administrator','super_admin'].includes(role))return null;
 const ids=allowedIds(access);if(!ids.length)return null;
 const key='loulous-dashboard-preferences:v1:'+uid;
 let pref=readPrefs(localStorage,key),plan=null,routes=null,selection=new Map(),family=[],expenses=[],fetching=false,dead=false,epoch=0,charts=[],dragged=null,hasFamily=false;
 const panel=create('section','account-panel dashboard-panel'),heading=create('div','dashboard-heading');heading.append(create('h3','','Tableau de bord'),create('p','hint','Relevés validés et sources autorisées. Les informations inconnues restent « — ».'));panel.append(heading);root.append(panel);
 const status=create('p','form-message','Chargement des sources…');status.setAttribute('role','status');
 const controls=create('div','statistics-controls dashboard-filters');
 const [lp,cp]=selectField('Période du tableau de bord',periods,initialPeriod());
 const [ls,cs]=selectField('État (planning)',[['','Tous']],'');
 const [lc,cc]=selectField('Destination (planning)',[['','Toutes']],'');
 const [lm,cm]=selectField('Transport du tableau de bord',[['all','Tous'],...Object.entries(MODES)],'all');
 const [lu,cu]=selectField('Unités du tableau de bord',[['both','km et miles'],['km','Kilomètres'],['mi','Miles']],pref.unit);
 const [lf,cf]=selectField('Voyageur partagé',[['','Tous les voyageurs autorisés']],'');
 const [lz,cz]=field('Mode simplifié','input',{type:'checkbox',checked:pref.simple});
 const [la,ca]=field('Zoom · du','input',{type:'date',min:DAYS[0],max:DAYS.at(-1),value:''});
 const [lb,cb]=field('Zoom · au','input',{type:'date',min:DAYS[0],max:DAYS.at(-1),value:''});
 controls.append(lp,lu);if(can(access,'general','read'))controls.append(ls,lc,lm);if(can(access,'family','read'))controls.append(lf);controls.append(la,lb,lz);
 const clear=button('Réinitialiser les filtres',()=>{cp.value='all';cs.value=cc.value=ca.value=cb.value=cf.value='';cm.value='all';draw()},'btn outline');
 const full=button('Plein écran',async()=>{try{if(document.fullscreenElement===panel)await document.exitFullscreen();else if(panel.requestFullscreen)await panel.requestFullscreen();else status.textContent='Plein écran indisponible sur cet appareil.'}catch{status.textContent='Plein écran indisponible.'}},'btn outline');
 const prefs=create('details','account-panel dashboard-prefs');prefs.append(create('summary','','Personnaliser les indicateurs'));
 const cards=create('div','dashboard-cards'),detail=create('div','dashboard-detail');
 panel.append(controls,create('p','hint','Le filtre transport concerne les distances et durées communes ; le filtre voyageur concerne uniquement les données familiales partagées.'),clear,full,prefs,status,cards,detail);
 let selected=ids.find(k=>!pref.hidden.includes(k))||ids[0];
 function persist(){if(!savePrefs(localStorage,key,pref))status.textContent='Préférences non mémorisées sur cet appareil.'}
 function setHidden(id,hide){pref.hidden=hide?[...new Set([...pref.hidden,id])]:pref.hidden.filter(k=>k!==id);persist();drawCards();drawPrefs()}
 function move(id,to){const from=pref.order.indexOf(id);if(from<0||to<0||to>=pref.order.length)return;pref.order.splice(from,1);pref.order.splice(to,0,id);persist();drawCards();drawPrefs()}
 function moveVisible(id,delta){const visible=pref.order.filter(k=>ids.includes(k)&&!pref.hidden.includes(k));const target=visible[visible.indexOf(id)+delta];if(target)move(id,pref.order.indexOf(target))}
 function drawPrefs(){
  prefs.replaceChildren(create('summary','','Personnaliser les indicateurs'),create('p','hint','Choisis les cartes visibles. Déplace-les avec les flèches ou par glisser-déposer. Les préférences sont locales à ton compte sur cet appareil.'));
  const grid=create('div','dashboard-checks');for(const id of pref.order.filter(k=>ids.includes(k))){const [l,c]=field(INDICATORS[id].label,'input',{type:'checkbox',checked:!pref.hidden.includes(id)});c.onchange=()=>setHidden(id,!c.checked);grid.append(l)}prefs.append(grid);
  if(can(access,'general','read')){const colorBox=create('details');colorBox.append(create('summary','','Couleurs des transports'));for(const [m,label] of Object.entries(MODES)){const [l,c]=field(label,'input',{type:'color',value:pref.colors[m]});c.onchange=()=>{pref.colors[m]=c.value;persist();draw()};colorBox.append(l)}prefs.append(colorBox)}
  prefs.append(button('Réinitialiser les préférences',()=>{pref=normalizePrefs();cu.value=pref.unit;cz.checked=pref.simple;persist();drawPrefs();draw()},'btn outline'));
 }
 const dates=()=>filteredDates({period:cp.value,city:cc.value,state:cs.value,plan,from:ca.value,to:cb.value});
 function get(id,ds=dates(),member=cf.value){return chartSeries({id,access,dates:ds,rows,plan,routes,selection,mode:cm.value,family,member,expenses})}
 function fmt(v,meta){return formatValue(v,meta.unit,pref.unit)}
 function drawCards(){
  cards.replaceChildren();const visible=pref.order.filter(k=>ids.includes(k)&&!pref.hidden.includes(k));
  if(!visible.length){cards.append(create('p','hint','Aucune carte sélectionnée. Ouvre Personnaliser les indicateurs.'));return;}
  for(const id of visible){const s=get(id),card=create('article','dashboard-card');card.draggable=true;card.ondragstart=e=>{dragged=id;e.dataTransfer?.setData('text/plain',id)};card.ondragover=e=>e.preventDefault();card.ondrop=e=>{e.preventDefault();if(dragged&&visible.includes(dragged)&&dragged!==id)move(dragged,pref.order.indexOf(id));dragged=null};card.ondragend=()=>{dragged=null};
   const title=create('h4','',s.meta.label),val=create('strong','',fmt(s.total,s.meta)),coverage=create('p','hint',s.known+'/'+s.byDay.length+' j renseignés'+(s.people!==null?' · '+s.people+' voyageur(s)':''));
   const actions=create('div','dashboard-card-actions');const up=button('←',()=>moveVisible(id,-1),'btn outline'),down=button('→',()=>moveVisible(id,1),'btn outline');up.setAttribute('aria-label','Déplacer '+s.meta.label+' avant');down.setAttribute('aria-label','Déplacer '+s.meta.label+' après');up.disabled=id===visible[0];down.disabled=id===visible.at(-1);actions.append(up,down,button('Détails',()=>{selected=id;drawDetail()},'btn outline'));card.append(title,val,coverage,actions);cards.append(card);
  }
 }
 function destroyCharts(){for(const c of charts)try{c.destroy()}catch{}charts=[]}
 function plot(node,config,run){
  if(typeof document.createElement('canvas').getContext!=='function')return;
  void loadChart().then(Chart=>{if(!Chart||dead||!live()||run!==epoch)return;
   const canvas=create('canvas','dashboard-canvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label',config.label);node.append(canvas);
   try{const theme=getComputedStyle(panel),ink=theme.getPropertyValue('--ink').trim()||'#444';const options={responsive:true,maintainAspectRatio:false,animation:false,plugins:{legend:{display:true,labels:{color:ink}}},...(config.type==='doughnut'?{}:{scales:{x:{ticks:{color:ink}},y:{beginAtZero:true,ticks:{color:ink}}}})};charts.push(new Chart(canvas,{type:config.type,data:config.data,options}));}catch{canvas.remove()}
  });
 }
 function drawDetail(){
  const run=++epoch;destroyCharts();detail.replaceChildren();if(dead||!live())return;
  if(!ids.includes(selected))selected=ids[0];
  const [li,ci]=selectField('Indicateur à explorer',ids.map(k=>[k,INDICATORS[k].label]),selected);
  let indicator=INDICATORS[selected];let choices=CHART_TYPES.filter(t=>!(t==='cumulative'&&indicator.category==='family'));
  const current=choices.includes(pref.chart[selected])?pref.chart[selected]:'bar';
  const [lt,ct]=selectField('Graphique',choices.map(k=>[k,k==='cumulative'&&indicator.kind==='max'?'Maximum progressif':types[k]]),current);
  const c=create('div','statistics-controls');c.append(li,lt);detail.append(c);ci.onchange=()=>{selected=ci.value;drawDetail()};ct.onchange=()=>{pref.chart[selected]=ct.value;persist();drawDetail()};
  const s=get(selected),ds=s.byDay;const type=ct.value;
  const data=type==='cumulative'?cumulative(ds,indicator.kind):ds;
  // Always keep an accessible table; missing values are null, not zero.
  const box=create('section','dashboard-chart account-panel');box.append(create('h4','',indicator.label),create('p','hint',s.known+'/'+ds.length+' jour(s) renseignés · '+(indicator.category==='family'?'Moyenne des voyageurs renseignés par jour ; total = moyenne des cumuls personnels connus (maximums pour altitude).':indicator.category==='finance'?'Registre transport uniquement, sans anciens relevés.':'Les jours manquants ne sont pas remplacés par zéro.')));
  if((data.some(d=>d.value!==null)||(['planned','distance','duration_planned','duration'].includes(selected)&&get(({planned:'distance',distance:'planned',duration_planned:'duration',duration:'duration_planned'})[selected]).known))&&!pref.simple){
   const series=[{label:indicator.label,data:data.map(d=>convert(d.value,pref.unit,indicator.unit)),borderColor:pref.colors[cm.value]||pref.colors.car,backgroundColor:pref.colors[cm.value]||pref.colors.car,spanGaps:false,tension:.15}];
   // Comparable sources only; same units, same dates.
   if(['planned','distance','duration_planned','duration'].includes(selected)){
    const other=({planned:'distance',distance:'planned',duration_planned:'duration',duration:'duration_planned'})[selected],o=get(other),od=type==='cumulative'?cumulative(o.byDay):o.byDay;
    series.push({label:o.meta.label,data:od.map(d=>convert(d.value,pref.unit,indicator.unit)),borderColor:pref.colors.ferry,backgroundColor:pref.colors.ferry,spanGaps:false,tension:.15});
   }
   const chartbox=create('div','dashboard-plot');box.append(chartbox);plot(chartbox,{label:indicator.label,type:type==='bar'?'bar':'line',data:{labels:ds.map(d=>short(d.day)),datasets:series}},run)
  }else if(!data.some(d=>d.value!==null))box.append(create('p','hint','Aucune donnée pour cette sélection.'));
  const dtable=create('details','account-panel');dtable.append(create('summary','','Détail des valeurs et dates'),table(['Journée','Valeur',...(indicator.category==='family'?['Voyageurs renseignés']:[])],data.map(p=>[p.day,fmt(p.value,indicator),...(indicator.category==='family'?[p.n??0]:[])])));box.append(dtable);detail.append(box);
  // Calendar uses raw data only; never presents missing as zero.
  const calendar=create('div','dashboard-calendar'),max=Math.max(1,...ds.map(x=>Math.abs(x.value??0)));
  for(const d of ds){const b=button(short(d.day)+' · '+fmt(d.value,indicator),()=>{cp.value=d.day;ca.value=cb.value='';draw()},'dashboard-day');if(d.value!==null){b.classList.add('known');b.style.setProperty?.('--intensity',String(.18+.82*Math.abs(d.value)/max))}else b.classList.add('missing');b.setAttribute('aria-label',d.day+' '+fmt(d.value,indicator));calendar.append(b)}
  const cal=create('section','account-panel');cal.append(create('h4','','Calendrier des relevés'),create('p','hint','Intensité relative à la plus grande valeur absolue connue ; — = donnée manquante. Clique une date pour la consulter.'),calendar);detail.append(cal);
  const compare=create('details','account-panel'),[l1,c1]=selectField('Première journée',DAYS.map(d=>[d,d]),dates()[0]||DAYS[0]),[l2,c2]=selectField('Deuxième journée',DAYS.map(d=>[d,d]),dates().at(-1)||DAYS.at(-1)),cmp=create('div','dashboard-compare');compare.append(create('summary','','Comparer deux journées'),create('p','hint','Comparaison indépendante de la période et de la destination sélectionnées.'),l1,l2,cmp);
  function compareDays(){const a=get(selected,[c1.value]),b=get(selected,[c2.value]);cmp.replaceChildren(table(['Date','Valeur'],[[c1.value,fmt(a.total,indicator)],[c2.value,fmt(b.total,indicator)],['Écart B − A',a.total===null||b.total===null?'—':fmt(b.total-a.total,indicator)]]));}c1.onchange=c2.onchange=compareDays;compareDays();detail.append(compare);
  const loc=locations(plan);if(loc.city.size>1){const ds=[...loc.city.keys()];const cityCompare=create('details','account-panel'),[l1,c1]=selectField('Première destination',ds.map(x=>[x,x]),ds[0]),[l2,c2]=selectField('Deuxième destination',ds.map(x=>[x,x]),ds[1]),out=create('div');cityCompare.append(create('summary','','Comparer deux destinations'),create('p','hint','Jours associés aux étapes du planning, pas une localisation GPS. Les périodes peuvent se chevaucher ; ne pas additionner.'),l1,l2,out);const f=()=>{out.replaceChildren(table(['Étape','Valeur','Jours renseignés'],[c1.value,c2.value].map(n=>{const s=get(selected,[...loc.city.get(n)]);return [n,fmt(s.total,indicator),s.known+'/'+s.byDay.length]})))};c1.onchange=c2.onchange=f;f();detail.append(cityCompare)}
  if(indicator.category==='family'&&hasFamily){const persons=new Map(family.map(r=>[r.member,r.name]));const comp=create('details','account-panel');comp.append(create('summary','','Comparaison des voyageurs autorisés'),table(['Voyageur','Valeur','Couverture'],[...persons].filter(([id])=>!cf.value||cf.value===id).flatMap(([id,name])=>{const x=get(selected,dates(),id);return x.known?[[name,fmt(x.total,indicator),x.known+'/'+x.byDay.length]]:[]})));detail.append(comp)}
  if(can(access,'general','read')){const breakdown=transportBreakdown(rows,dates(),access,cm.value);const p=create('section','account-panel');p.append(create('h4','','Répartition des distances communes réalisées'),create('p','hint','Uniquement les kilomètres connus, sans marche personnelle. Les transports non renseignés ne sont pas représentés.'));
   if(breakdown.length){p.append(table(['Transport','Distance'],breakdown.map(x=>[x.label,formatValue(x.value,'km',pref.unit)])));if(!pref.simple&&breakdown.some(x=>x.value>0)){const chartbox=create('div','dashboard-plot');p.append(chartbox);plot(chartbox,{label:'Répartition des transports',type:'doughnut',data:{labels:breakdown.map(x=>x.label),datasets:[{label:'Distance',data:breakdown.map(x=>convert(x.value,pref.unit,'km')),backgroundColor:breakdown.map(x=>pref.colors[x.mode])}]}},run)}}else p.append(create('p','hint','Aucune distance commune connue.'));detail.append(p)}
 }
 function draw(){if(dead||!live())return;pref.simple?panel.classList.add('dashboard-simple'):panel.classList.remove('dashboard-simple');drawCards();drawDetail()}
 for(const c of [cp,cs,cc,cm,cf,ca,cb])c.onchange=draw;
 cu.onchange=()=>{pref.unit=cu.value;persist();draw()};cz.onchange=()=>{pref.simple=cz.checked;persist();draw()};
 drawPrefs();draw();
 async function reload(){
  if(fetching||dead||!live())return;fetching=true;
  const [f,e]=await Promise.allSettled([can(access,'family','read')?Auth.rpc('loulous_family_read'):Promise.resolve([]),can(access,'finance','read')?Auth.rpc('loulous_transport_read'):Promise.resolve([])]);
  fetching=false;if(dead||!live())return;
  const nextFamily=f.status==='fulfilled'&&Array.isArray(f.value)?f.value:[],nextExpenses=e.status==='fulfilled'&&Array.isArray(e.value)?e.value:[];
  hasFamily=f.status==='fulfilled'&&Array.isArray(f.value);
  const changed=JSON.stringify(nextFamily)!==JSON.stringify(family)||JSON.stringify(nextExpenses)!==JSON.stringify(expenses);
  family=nextFamily;expenses=nextExpenses;replaceOptions(cf,[['','Tous les voyageurs autorisés'],...[...new Map(family.map(r=>[r.member,r.name]))]],cf.value);
  status.textContent=(can(access,'family','read')&&!hasFamily?'Source familiale indisponible. ':'')+(can(access,'finance','read')&&e.status!=='fulfilled'?'Registre détaillé indisponible.':'');if(changed)draw();
 }
 void sourcePromise.then(({plan:p,routes:r})=>{if(dead||!live())return;plan=p;routes=r;selection=defaultSelections(routes);const loc=locations(plan);replaceOptions(cs,[['','Tous'],...[...loc.state.keys()].map(x=>[x,x])],cs.value);replaceOptions(cc,[['','Toutes'],...[...loc.city.keys()].map(x=>[x,x])],cc.value);draw()}).catch(()=>{});
 void reload();
 return {reload,dispose:()=>{dead=true;epoch++;destroyCharts()},setSelection:s=>{selection=s;draw()}};
}
