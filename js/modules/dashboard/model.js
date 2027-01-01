import {DAYS} from '../preparation/model.js?v=0.8.31';
import {MODES} from '../trips/model.js?v=0.8.31';
import {can,manualDistances,manualDurations,FIELDS} from '../statistics/daily-model.js?v=0.8.31';
import {buildStats,datesFor} from '../statistics/model.js?v=0.8.31';
export const INDICATORS={
 planned:{label:'Distance prévue',category:'general',unit:'km',kind:'sum'},
 distance:{label:'Distance réalisée',category:'general',unit:'km',kind:'sum'},
 duration_planned:{label:'Durée de déplacement prévue',category:'general',unit:'min',kind:'sum'},
 duration:{label:'Durée de déplacement réalisée',category:'general',unit:'min',kind:'sum'},
 activities:{label:'Activités réalisées',category:'general',unit:'',kind:'sum'},
 progress:{label:'Activités prévues',category:'general',unit:'',kind:'sum'},
 ...Object.fromEntries(FIELDS.personal.map(([k,label])=>['own_'+k,{label:'Moi · '+label,category:'personal',unit:k.endsWith('_km')?'km':k.endsWith('_min')?'min':k.endsWith('_m')?'m':'',kind:k==='altitude_max_m'?'max':'sum',field:k}])),
 ...Object.fromEntries(FIELDS.personal.map(([k,label])=>['family_'+k,{label:'Famille · '+label,category:'family',unit:k.endsWith('_km')?'km':k.endsWith('_min')?'min':k.endsWith('_m')?'m':'',kind:'mean',field:k}])),
 fuel:{label:'Carburant détaillé',category:'finance',unit:'USD',kind:'sum',expense:'fuel'},
 parking:{label:'Parkings détaillés',category:'finance',unit:'USD',kind:'sum',expense:'parking'},
 toll:{label:'Péages détaillés',category:'finance',unit:'USD',kind:'sum',expense:'toll'}
};
export const DEFAULT_ORDER=['planned','distance','duration','activities','own_steps','own_walk_km','own_photos','family_steps','fuel'];
export const CHART_TYPES=['bar','line','cumulative'];
export const TRANSPORT_KEYS={car:'car_km',air:'air_km',train:'train_km',transit:'transit_km',ferry:'ferry_km'};
export const colors={car:'#3378bc',air:'#9e76bd',walk:'#278a65',train:'#bd7736',transit:'#c05768',ferry:'#448c99'};
export function allowedIds(access){return Object.keys(INDICATORS).filter(k=>can(access,INDICATORS[k].category,'read'));}
export function normalizePrefs(raw={}){
 if(!raw||typeof raw!=='object')raw={};
 const order=Array.isArray(raw.order)?[...new Set(raw.order.filter(k=>Object.hasOwn(INDICATORS,k)))]:DEFAULT_ORDER;
 const hidden=Array.isArray(raw.hidden)?[...new Set(raw.hidden.filter(k=>Object.hasOwn(INDICATORS,k)))]:[];
 const chart={};for(const k of Object.keys(INDICATORS))if(CHART_TYPES.includes(raw.chart?.[k]))chart[k]=raw.chart[k];
 const palette={...colors};for(const k of Object.keys(colors))if(/^#[a-fA-F0-9]{6}$/.test(raw.colors?.[k]||''))palette[k]=raw.colors[k];
 return {order:[...order,...Object.keys(INDICATORS).filter(k=>!order.includes(k))],hidden:raw.hidden===undefined?Object.keys(INDICATORS).filter(k=>!DEFAULT_ORDER.includes(k)):hidden,chart,colors:palette,unit:['km','mi','both'].includes(raw.unit)?raw.unit:'both',simple:raw.simple===true};
}
export function readPrefs(storage,key){try{return normalizePrefs(JSON.parse(storage.getItem(key)||'{}'))}catch{return normalizePrefs()}}
export function savePrefs(storage,key,p){try{storage.setItem(key,JSON.stringify(normalizePrefs(p)));return true}catch{return false}}
export function locations(plan){
 const city=new Map(),state=new Map();if(!plan)return {city,state};
 for(const s of plan.stages||[]){for(const [map,label] of [[city,[s.city,s.state].filter(Boolean).join(', ')],[state,s.state]])if(label){const dates=map.get(label)||new Set();for(const d of DAYS)if(d>=s.start_date&&d<=s.end_date)dates.add(d);map.set(label,dates);}}
 return {city,state};
}
export function filteredDates({period='all',city='',state='',plan=null,from='',to=''}){
 const loc=locations(plan);return datesFor(period).filter(d=>(!city||loc.city.get(city)?.has(d))&&(!state||loc.state.get(state)?.has(d))&&(!from||d>=from)&&(!to||d<=to));
}
const finite=v=>Number.isFinite(v);
const sum=vs=>{const a=vs.filter(finite);return a.length?a.reduce((n,x)=>n+x,0):null;};
const max=vs=>{const a=vs.filter(finite);return a.length?Math.max(...a):null;};
const mean=vs=>{const a=vs.filter(finite);return a.length?sum(a)/a.length:null;};
export function chartSeries({id,access,dates,rows,plan=null,routes=null,selection=new Map(),mode='all',family=[],member='',expenses=[]}){
 const meta=INDICATORS[id];if(!meta||!can(access,meta.category,'read'))return null;
 const general=meta.category==='general',p=general?buildStats({plan,routes,selection,dates,mode}):null;
 const actual=general?manualDistances(rows,dates,mode):null,dur=general?manualDurations(rows,dates,mode):null;
 const own=new Map(rows.filter(r=>r.category==='personal'&&r.validated&&!r.deleted).map(r=>[r.day,r.values]));
 const shared=family.filter(r=>!member||r.member===member);
 const byDay=dates.map((day,i)=>{
  let value=null,n=null;
  if(general){const d=p.days[i];value=({planned:d.meters===null?null:d.meters/1000,distance:actual.byDay.has(day)?actual.byDay.get(day)/1000:null,duration_planned:d.seconds===null?null:d.seconds/60,duration:dur.byDay.has(day)?dur.byDay.get(day)/60:null,activities:d.done,progress:d.planned})[id];}
  else if(meta.category==='personal')value=own.get(day)?.[meta.field]??null;
  else if(meta.category==='family'){const xs=shared.filter(r=>r.day===day&&finite(r.values?.[meta.field])).map(r=>r.values[meta.field]);n=xs.length;value=mean(xs);}
  else if(meta.category==='finance')value=sum(expenses.filter(r=>r.kind==='expense'&&!r.deleted&&r.day===day&&r.payload?.expense_type===meta.expense).map(r=>r.payload.amount_usd));
  return {day,value:finite(value)?value:null,n};
 });
 const values=byDay.map(d=>d.value);
 // Famille : moyenne des cumuls (ou maximums altitude) des voyageurs connus, pas somme des moyennes journalières.
 let total=meta.kind==='max'?max(values):sum(values),people=null;
 if(meta.category==='family'){const groups=new Map();for(const r of shared.filter(r=>dates.includes(r.day)&&finite(r.values?.[meta.field]))){const a=groups.get(r.member)||[];a.push(r.values[meta.field]);groups.set(r.member,a)}people=groups.size;total=mean([...groups.values()].map(v=>meta.field==='altitude_max_m'?max(v):sum(v)));}
 return {id,meta,byDay,total,known:values.filter(finite).length,people};
}
export function cumulative(points,kind='sum'){
 let acc=null;return points.map(p=>{if(p.value===null)return {...p,value:null};acc=acc===null?p.value:kind==='max'?Math.max(acc,p.value):acc+p.value;return {...p,value:acc}});
}
export function transportBreakdown(rows,dates,access,mode='all'){
 if(!can(access,'general','read'))return [];
 return Object.entries(TRANSPORT_KEYS).filter(([m])=>mode==='all'||mode===m).map(([m,k])=>({mode:m,label:MODES[m],value:sum(rows.filter(r=>r.category==='general'&&r.validated&&!r.deleted&&dates.includes(r.day)).map(r=>r.values[k]))})).filter(x=>x.value!==null);
}
export function convert(v,unit,metric){return v===null?null:metric==='km'&&unit==='mi'?v/1.609344:v}
export function formatValue(v,metric,unit='both'){
 if(v===null||!finite(v))return '—';const fmt=n=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(n);
 if(metric==='km')return unit==='mi'?fmt(v/1.609344)+' mi':fmt(v)+' km'+(unit==='both'?' · '+fmt(v/1.609344)+' mi':'');
 return fmt(v)+(metric?' '+metric:'');
}
