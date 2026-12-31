import {DAYS} from '../preparation/model.js?v=0.8.28';
import {FIELDS} from '../statistics/daily-model.js?v=0.8.28';
import {validateProjection,validateDraft,rowKey} from './model.js?v=0.8.28';

// Only additive, non-financial metrics. Separate common transport from personal
// activity: walking is not added to the transport distance of the family.
export const METRICS=Object.freeze([
 {id:'transport',category:'general',label:'Distance des transports communs',unit:'km',keys:['car_km','air_km','train_km','transit_km','ferry_km']},
 {id:'car',category:'general',label:'Distance en voiture',unit:'km',keys:['car_km']},
 {id:'drive',category:'general',label:'Temps de conduite',unit:'min',keys:['drive_min']},
 {id:'steps',category:'personal',label:'Mes pas',unit:'pas',keys:['steps']},
 {id:'walk',category:'personal',label:'Ma distance à pied',unit:'km',keys:['walk_km']},
 {id:'photos',category:'personal',label:'Mes photos déclarées',unit:'photos',keys:['photos']},
 {id:'visits',category:'personal',label:'Mes visites déclarées',unit:'visites',keys:['visits']}
]);
export function availableMetrics(p){return METRICS.filter(m=>p.permissions[m.category]?.includes('read')&&p.permissions[m.category]?.includes('export'))}
export function dailySeries(p,metricId,{pending=[]}={}){
 validateProjection(p);
 const m=availableMetrics(p).find(x=>x.id===metricId);if(!m)throw Error('Indicateur non autorisé.');
 const dates=DAYS.filter(d=>d>=p.from&&d<=p.to),rows=new Map(p.daily.map(r=>[rowKey(r.day,r.category),r]));
 const local=new Map(pending.filter(r=>r.category===m.category).map(r=>[rowKey(r.day,r.category),r]));
 const series=dates.map(day=>{
  const key=rowKey(day,m.category),edit=local.get(key),row=edit||rows.get(key);
  const known=row&&!row.deleted&&row.validated?m.keys.filter(k=>Number.isFinite(row.values?.[k])):[];
  return {day,value:known.length?known.reduce((n,k)=>n+row.values[k],0):null,local:!!edit,partial:known.length>0&&known.length<m.keys.length,draft:!!row&&!row.deleted&&!row.validated};
 });
 const known=series.filter(r=>r.value!==null);
 return {metric:m,series,total:known.length?known.reduce((n,r)=>n+r.value,0):null,known:known.length,days:dates.length,partial:known.some(r=>r.partial)||known.length<dates.length,local:series.some(r=>r.local)};
}
export function summarizeDraft(d){validateDraft(d);return availableMetrics(d.projection).map(m=>dailySeries(d.projection,m.id,{pending:d.pending}));}
export const numberLabel=n=>n===null?'—':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(n);
export function coverage(p){
 validateProjection(p);
 const days=DAYS.filter(d=>d>=p.from&&d<=p.to);
 return Object.keys(FIELDS).filter(c=>p.permissions[c]?.includes('read')).map(c=>{
  const rows=p.daily.filter(r=>r.category===c&&!r.deleted),validated=rows.filter(r=>r.validated).length;
  return {category:c,validated,drafts:rows.length-validated,missing:days.length-rows.length,days:days.length};
 });
}
// PNG is drawn exclusively from the fresh, rights-filtered server projection.
// No screenshot of the UI, names, notes, locations or other categories.
export function drawMetricChart(canvas,p,metricId){
 const s=dailySeries(p,metricId),ctx=canvas.getContext('2d');if(!ctx)throw Error('Graphique indisponible sur cet appareil.');
 canvas.width=1440;canvas.height=840;
 ctx.fillStyle='#f8f6ef';ctx.fillRect(0,0,1440,840);
 ctx.fillStyle='#18384a';ctx.font='bold 34px sans-serif';ctx.fillText('LES LOULOUS AUX USA · 2027',56,65);
 ctx.font='bold 30px sans-serif';ctx.fillText(s.metric.label,56,126);
 ctx.font='23px sans-serif';ctx.fillText(p.from+' au '+p.to+' · '+s.known+'/'+s.days+' jours renseignés',56,166);
 ctx.font='bold 33px sans-serif';ctx.fillText('Total renseigné : '+numberLabel(s.total)+(s.total===null?'':' '+s.metric.unit),56,222);
 const top=292,bottom=654,left=78,right=1384,slot=(right-left)/s.days,max=Math.max(1,...s.series.map(r=>r.value??0));
 ctx.strokeStyle='#c2c8c8';ctx.beginPath();ctx.moveTo(left,bottom);ctx.lineTo(right,bottom);ctx.stroke();
 ctx.font='15px sans-serif';ctx.textAlign='center';
 for(const [i,r] of s.series.entries()){
  const x=left+slot*(i+.5),w=Math.min(slot*.62,44);
  if(r.value!==null){const h=r.value/max*(bottom-top);ctx.fillStyle='#267b70';ctx.fillRect(x-w/2,bottom-Math.max(2,h),w,Math.max(2,h));ctx.fillStyle='#18384a';ctx.fillText(numberLabel(r.value),x,bottom-Math.max(2,h)-7);}
  else{ctx.fillStyle='#777';ctx.fillText('—',x,bottom-8);}
  ctx.save();ctx.translate(x,bottom+15);ctx.rotate(-Math.PI/3);ctx.textAlign='right';ctx.fillStyle='#18384a';ctx.fillText(r.day.slice(8)+'/'+r.day.slice(5,7),0,0);ctx.restore();
 }
 ctx.textAlign='left';ctx.font='21px sans-serif';ctx.fillStyle='#18384a';ctx.fillText('Relevés validés uniquement · — = donnée absente ou non validée',56,767);
 ctx.font='20px sans-serif';ctx.fillText(s.partial?'Couverture partielle : le total ne représente pas nécessairement tout le voyage.':'Tous les jours de la période sont renseignés.',56,798);
 return s;
}
