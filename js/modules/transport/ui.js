import {Auth} from '../../services/auth.js?v=0.8.29';
import {create} from '../../utils/dom.js?v=0.8.29';
import {field,selectField,button} from '../../components/account-ui.js?v=0.8.29';
import {DAYS,dateNow} from '../preparation/model.js?v=0.8.29';
import {can,sourceError} from '../statistics/daily-model.js?v=0.8.29';
import {KINDS,CATEGORY,IDS,FIELDS,FUEL,EXPENSE,GALLON_L,MILE_KM,parseTransport,consumption,expenseTotals,decimal,money,round} from './model.js?v=0.8.29';
const labelOf=(r)=>r.kind==='vehicle'?r.payload.make+' '+(r.payload.model||''):r.kind==='fuel'?r.payload.station:r.kind==='expense'?EXPENSE[r.payload.expense_type]:r.kind==='rate'?'1 USD = '+r.payload.eur_per_usd+' EUR':r.payload.name;
const liveRows=rows=>rows.filter(r=>!r.deleted);
export async function renderTransport(root,access,live,refresh,dailyRows=[]){
 const kinds=Object.keys(KINDS).filter(k=>can(access,CATEGORY[k],'read'));if(!kinds.length)return;
 const section=create('details','account-panel transport-root');section.append(create('summary','','Véhicule, carburant et dépenses'));root.append(section);
 const status=create('p','form-message','Chargement du registre…');status.setAttribute('role','status');section.append(status);
 let rows;try{rows=await Auth.rpc('loulous_transport_read');if(!Array.isArray(rows))throw Error('Réponse invalide.');}catch(e){if(live())status.textContent=sourceError(e);return}if(!live())return;
 status.textContent='';const summary=create('div','statistics-grid'),panel=create('div','transport-panel');
 const [lk,kindSelect]=selectField('Registre',kinds.map(k=>[k,KINDS[k]]),kinds[0]);section.append(summary,lk,panel);
 let kind=kinds[0],selectedId=null,busy=false,epoch=0;
 const getRate=()=>liveRows(rows).find(r=>r.kind==='rate')?.payload.eur_per_usd;
 const metric=(title,val,info)=>{const a=create('div','statistics-metric');a.append(create('h3','',title),create('strong','',val),create('p','hint',info));return a};
 function drawSummary(){
  summary.replaceChildren();const active=liveRows(rows),rate=getRate();
  if(can(access,'vehicle','read')){const p=active.find(r=>r.kind==='vehicle')?.payload||{};summary.append(metric('Véhicule',p.make?[p.make,p.model].filter(Boolean).join(' '):'—','Location · fiche du véhicule'),metric('Kilométrage réel (compteur)',Number.isFinite(p.initial_km)&&Number.isFinite(p.final_km)?decimal(p.final_km-p.initial_km)+' km':'—','Compteurs initial et final du véhicule'))}
  if(can(access,'fuel','read')){
   const stats=consumption(active,can(access,'finance','read')?active:[]);
   summary.append(metric('Carburant ajouté',stats.totalLiters===null?'—':decimal(stats.totalLiters)+' L / '+decimal(stats.totalLiters/GALLON_L)+' gal US',stats.fillCount+' plein(s) enregistrés, complets ou partiels'),
    metric('Consommation moyenne',stats.l100===null?'—':decimal(stats.l100)+' L/100 km · '+decimal(stats.mpg)+' MPG US',stats.intervals.length+' intervalle(s) plein à plein exploitable(s)'));
   if(can(access,'finance','read')){
    summary.append(metric('Coût aux 100 km',stats.usd100===null?'—':money(stats.usd100,rate),'Uniquement intervalles avec toutes dépenses liées'));
    const linked=active.filter(r=>r.kind==='fuel').map(r=>({liters:r.payload.liters,expense:active.find(e=>e.kind==='expense'&&e.payload.ref===r.id)})).filter(r=>r.expense);
    const ref=active.find(r=>r.kind==='rate')?.payload.france_eur_per_l;
    if(linked.length){const usdL=linked.reduce((a,r)=>a+r.expense.payload.amount_usd,0)/linked.reduce((a,r)=>a+r.liters,0);summary.append(metric('Prix US pondéré / litre',money(usdL,rate),Number.isFinite(rate)&&Number.isFinite(ref)?'France (référence saisie) : '+decimal(ref)+' EUR/L · écart '+decimal(usdL*rate-ref)+' EUR/L':linked.length+' plein(s) avec dépense liée'))}
   }
  }
  if(can(access,'parking','read'))summary.append(metric('Arrêts pratiques',active.filter(r=>r.kind==='parking').length+' parkings · '+active.filter(r=>r.kind==='toll').length+' péages','Nombre d’enregistrements'));
  if(can(access,'finance','read')){
   const t=expenseTotals(active);summary.append(metric('Dépenses détaillées',money(t.total,rate),Number.isFinite(rate)?'Taux fixe : 1 USD = '+rate+' EUR':'Taux fixe à renseigner'));
   const manual=dailyRows.filter(r=>r.category==='finance'&&r.validated&&!r.deleted).flatMap(r=>Object.values(r.values)).filter(v=>Number.isFinite(v));
   if(manual.length)summary.append(metric('Anciens relevés financiers',money(manual.reduce((a,b)=>a+b,0),rate),'Séparés du registre détaillé : ne pas additionner ces deux totaux.'));
  }
 }
 function updateRef(old,field,expType,day,ref){
  if(!ref)return;const previous=ref.value||old?.payload.ref||'';
  ref.replaceChildren();const options=[['','Aucun lien']];
  for(const r of liveRows(rows))if(r.kind===expType.value&&r.day===day.value)options.push([r.id,labelOf(r)+' · '+r.day]);
  if(previous&&!options.some(x=>x[0]===previous))options.push([previous,'Lien existant (hors sélection ou non visible)']);
  for(const [v,t] of options){const o=create('option','',t);o.value=v;ref.append(o)}ref.value=previous;
 }
 function draw(){
  epoch++;panel.replaceChildren();status.textContent='';drawSummary();
  const cat=CATEGORY[kind],all=rows.filter(r=>r.kind===kind),active=liveRows(all),old=IDS[kind]?all.find(r=>r.id===IDS[kind]):all.find(r=>r.id===selectedId);
  const title=create('h3','',KINDS[kind]);panel.append(title);
  if(!IDS[kind]){
   const list=create('div','transport-list');
   for(const r of active){const line=create('div','transport-record'),b=button((r.day||'')+' · '+labelOf(r),()=>{if(!busy){selectedId=r.id;draw()}},'btn outline');line.append(b);
    if(kind==='fuel'){
     const p=r.payload;line.append(create('p','hint',decimal(p.liters)+' L · '+decimal(p.liters/GALLON_L)+' gal US · '+(p.full?'Complet':'Partiel')+(p.odometer_km!==undefined?' · '+decimal(p.odometer_km)+' km':'')));
     if(can(access,'finance','read')){const e=liveRows(rows).find(x=>x.kind==='expense'&&x.payload.ref===r.id);if(e)line.append(create('p','',money(e.payload.amount_usd,getRate())+' · '+money(e.payload.amount_usd/p.liters,getRate())+'/L · '+money(e.payload.amount_usd/(p.liters/GALLON_L),getRate())+'/gal US'))}
    }
    if(kind==='expense')line.append(create('p','',money(r.payload.amount_usd,getRate())));
    if(r.payload.latitude!==undefined&&r.payload.longitude!==undefined){const a=create('a','btn outline','Voir sur la carte externe');a.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(r.payload.latitude+','+r.payload.longitude);a.target='_blank';a.rel='noopener noreferrer';line.append(a)}
    list.append(line);
   }
   if(!active.length)list.append(create('p','hint','Aucun enregistrement.'));
   panel.append(list);
   const retired=all.filter(r=>r.deleted);if(retired.length){const d=create('details','account-panel');d.append(create('summary','','Fiches retirées'));for(const r of retired)d.append(button((r.day||'')+' · '+r.id.slice(0,8),()=>{if(!busy){selectedId=r.id;draw()}},'btn outline'));panel.append(d);}

   if(can(access,cat,'create'))panel.append(button('Nouvelle fiche',()=>{if(!busy){selectedId=null;draw()}},'btn outline'));
  }
  if(kind==='fuel'){
   const c=consumption(liveRows(rows),can(access,'finance','read')?liveRows(rows):[]),d=create('details','account-panel');d.append(create('summary','','Détail des intervalles plein à plein'));
   if(!c.intervals.length)d.append(create('p','hint','Deux pleins complets, kilomètres croissants et quantités intermédiaires sont nécessaires. Ordre ambigu ou carburants différents : intervalle ignoré.'));
   for(const x of c.intervals)d.append(create('p','',x.from+' → '+x.to+' : '+decimal(x.km)+' km · '+decimal(x.liters)+' L · '+decimal(x.l100)+' L/100 km · '+decimal(x.mpg)+' MPG US'+(can(access,'finance','read')?' · '+money(x.usd100,getRate())+'/100 km':'')));panel.append(d);
  }
  if(kind==='expense'){const totals=expenseTotals(rows);for(const [k,v] of Object.entries(totals.byType))panel.append(create('p','',EXPENSE[k]+' : '+money(v,getRate())));const tip=create('details','account-panel');tip.append(create('summary','','Calculateur de pourboire facultatif'));const [la,amount]=field('Montant USD','input',{type:'number',min:'0',step:'.01'}),[lp,pct]=field('Pourcentage choisi','input',{type:'number',min:'0',max:'100',step:'.1'}),res=create('p','hint');tip.append(la,lp,button('Calculer',()=>{const a=Number(amount.value),p=Number(pct.value);res.textContent=amount.value&&pct.value&&Number.isFinite(a)&&Number.isFinite(p)&&a>=0&&p>=0&&p<=100?'Pourboire : '+money(a*p/100,getRate())+' · Total : '+money(a*(1+p/100),getRate()):'Saisis deux valeurs valides.'},'btn outline'),res);panel.append(tip)}
  const exists=!!old&&!old.deleted,write=can(access,cat,exists?'update':'create');
  if(!IDS[kind]&&!old&&!write)return;
  panel.append(create('h4','',exists?'Fiche · révision '+old.revision:'Nouvelle fiche'));
  const form=create('div','stats-fields'),inputs={},base=exists?old.payload:{};
  const day=IDS[kind]?null:selectField('Journée',DAYS.map(x=>[x,x.slice(8)+' juillet']),old?.day||(DAYS.includes(dateNow())?dateNow():DAYS[1]));
  if(day){day[1].disabled=!write;form.append(day[0])}
  let volume=null,odo=null;if(kind==='fuel'){const [lv,cv]=selectField('Unité de quantité',[['l','Litres'],['gal','Gallons US']],'l'),[lo,co]=selectField('Unité du compteur',[['km','Kilomètres'],['mi','Miles']],'km');volume=cv;odo=co;cv.disabled=co.disabled=!write;form.append(lv,lo)}
  for(const f of FIELDS[kind]){
   let l,c;
   if(f.type==='select'){[l,c]=selectField(f.label,Object.entries(f.choices),base[f.key]??Object.keys(f.choices)[0]);}
   else if(f.type==='ref'){[l,c]=selectField(f.label,[['','Aucun lien']],base[f.key]||'');}
   else if(f.type==='checkbox'){[l,c]=field(f.label,'input',{type:'checkbox',checked:base[f.key]??false});}
   else{[l,c]=field(f.label,'input',{type:f.type,value:base[f.key]??'',...(f.type==='number'?{step:String(10**-f.dec),min:String(f.min),max:String(f.max)}:{})});}
   c.disabled=!write;inputs[f.key]=c;form.append(l);
  }
  if(kind==='expense'){updateRef(old,null,inputs.expense_type,day[1],inputs.ref);inputs.expense_type.onchange=day[1].onchange=()=>{inputs.ref.value='';updateRef(null,null,inputs.expense_type,day[1],inputs.ref)}}
  if(kind==='fuel'){let oldUnit='l',oldOdo='km';volume.onchange=()=>{if(inputs.liters.value!==''){const n=Number(inputs.liters.value);if(Number.isFinite(n))inputs.liters.value=String(round(oldUnit==='l'?n/GALLON_L:n*GALLON_L,3));}oldUnit=volume.value};odo.onchange=()=>{if(inputs.odometer_km.value!==''){const n=Number(inputs.odometer_km.value);if(Number.isFinite(n))inputs.odometer_km.value=String(round(oldOdo==='km'?n/MILE_KM:n*MILE_KM,2));}oldOdo=odo.value;};}
  panel.append(form);
  if(kind==='expense')panel.append(create('p','hint','Le taux fixe est une conversion indicative ; renseigne le cours choisi dans Taux de conversion. Ne pas additionner automatiquement aux relevés financiers quotidiens.'));
  const actions=create('div','statistics-controls'),history=create('div','transport-history');panel.append(actions,history);
  async function save(action){
   if(busy||!live())return;const id=old?.id||IDS[kind]||crypto.randomUUID(),date=day?day[1].value:null;
   let payload={};if(action==='save'){try{payload=parseTransport(kind,date,Object.fromEntries(FIELDS[kind].map(f=>[f.key,f.type==='checkbox'?inputs[f.key].checked:inputs[f.key].value])),{volume:volume?.value,odometer:odo?.value})}catch(e){status.textContent=e.message;return}}
   if(action==='delete'&&!confirm('Retirer cette fiche ? Les versions précédentes restent dans l’historique. Une dépense liée n’est pas supprimée automatiquement.'))return;
   busy=true;kindSelect.disabled=true;const run=epoch;for(const b of actions.children)b.disabled=true;
   try{await Auth.rpc('loulous_transport_write',{p_id:id,p_kind:kind,p_day:date,p_payload:payload,p_revision:old?.revision||0,p_action:action});if(!live()||run!==epoch)return;rows=await Auth.rpc('loulous_transport_read');if(!live()||run!==epoch)return;selectedId=action==='save'?id:null;draw();status.textContent=action==='save'?'Fiche enregistrée.':'Fiche retirée.'}
   catch(e){if(live()&&run===epoch)status.textContent=sourceError(e)}
   finally{busy=false;if(live()){kindSelect.disabled=false;for(const b of actions.children)b.disabled=false}}
  }
  if(write)actions.append(button('Enregistrer',()=>save('save')));
  if(exists&&can(access,cat,'delete'))actions.append(button('Retirer',()=>save('delete'),'btn outline'));
  if(old)actions.append(button('Historique',async()=>{const run=epoch;try{const h=await Auth.rpc('loulous_transport_history',{p_id:old.id});if(!live()||run!==epoch)return;history.replaceChildren();for(const r of h){const x=create('div','stats-history-entry');x.append(create('strong','','Révision '+r.revision+' · '+(r.deleted?'Retirée':'Enregistrée')),create('p','hint',new Date(r.updated_at).toLocaleString('fr-FR')));for(const f of FIELDS[kind])if(Object.hasOwn(r.payload,f.key))x.append(create('p','',f.label+' : '+String(r.payload[f.key])));history.append(x)}}catch(e){if(live()&&run===epoch)status.textContent=sourceError(e)}},'btn outline'));
 }
 kindSelect.onchange=()=>{if(!busy){kind=kindSelect.value;selectedId=null;draw()}};draw();
}
