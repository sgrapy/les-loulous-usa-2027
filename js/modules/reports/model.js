import {DAYS} from '../preparation/model.js?v=0.8.30';
import {manualDistances,manualDurations,can} from '../statistics/daily-model.js?v=0.8.30';
import {buildStats,defaultSelections} from '../statistics/model.js?v=0.8.30';
export const MOODS={great:'Géniale',good:'Bonne',mixed:'Mitigée',tired:'Fatigante',difficult:'Difficile'};
export const TEXTS={title:120,summary:4000,favorite:1000,anecdote:1500,weather:120};
export function parseReport(raw){
 if(!raw||Object.keys(raw).some(k=>!Object.hasOwn(TEXTS,k)&&!['mood','rating','temp_min_c','temp_max_c'].includes(k)))throw Error('Champ inconnu.');
 const out={};
 for(const [k,max] of Object.entries(TEXTS)){const v=String(raw[k]??'').trim();if(v.length>max)throw Error('Texte trop long : '+k);if(v)out[k]=v;}
 if(!out.title)throw Error('Titre obligatoire.');
 if(raw.mood){if(!Object.hasOwn(MOODS,raw.mood))throw Error('Humeur invalide.');out.mood=raw.mood;}
 for(const k of ['rating','temp_min_c','temp_max_c']){
  if(raw[k]===undefined||raw[k]===null||String(raw[k]).trim()==='')continue;
  const s=String(raw[k]).trim().replace(',','.');if(!/^-?\d+(?:\.\d)?$/.test(s))throw Error('Valeur numérique invalide.');
  const n=Number(s);if(k==='rating'?(n<1||n>5||!Number.isInteger(n)):(n< -60||n>65))throw Error('Valeur hors limites.');out[k]=n;
 }
 if(out.temp_min_c!==undefined&&out.temp_max_c!==undefined&&out.temp_min_c>out.temp_max_c)throw Error('Les températures minimale et maximale sont inversées.');
 return out;
}
export function localDay(now=new Date()){return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')}
export function suggestReport(now,reports){const d=localDay(now);return DAYS.includes(d)&&now.getHours()>=20&&!reports.some(r=>r.day===d&&!r.deleted&&r.validated)?d:null;}
export const validRows=(rows,c,dates)=>rows.filter(r=>r.category===c&&r.validated&&!r.deleted&&dates.includes(r.day));
export function sumField(rows,k){const v=rows.map(r=>r.values?.[k]).filter(Number.isFinite);return {value:v.length?v.reduce((a,b)=>a+b,0):null,days:v.length};}
export function summary({rows,access,dates,plan=null,routes=null,expenses=[]}){
 const general=can(access,'general','read')?validRows(rows,'general',dates):[],personal=can(access,'personal','read')?validRows(rows,'personal',dates):[];
 const dist=manualDistances(general,dates),dur=manualDurations(general,dates);
 const planned=can(access,'general','read')?buildStats({plan,routes,selection:defaultSelections(routes),dates}):null;
 const details=can(access,'general','read')&&plan?plan.events.filter(e=>dates.includes(e.date)&&!e.id.startsWith('daymeta-')&&!e.id.startsWith('daytask-')):null;
 const dailyFinance=can(access,'finance','read')?sumField(validRows(rows,'finance',dates),'fuel_usd'):null;
 const fuel=can(access,'finance','read')?expenses.filter(r=>r.kind==='expense'&&!r.deleted&&dates.includes(r.day)&&r.payload.expense_type==='fuel').map(r=>r.payload.amount_usd).filter(Number.isFinite):[];
 return {dist,dur,planned,details,personal,general,dailyFinance,ledgerFuel:fuel.length?fuel.reduce((a,b)=>a+b,0):null};
}
// Records chronologiques sur valeurs réellement renseignées. Une égalité ne bat pas un record.
export function recordSeries(entries,lower=false){
 const sorted=[...entries].filter(e=>Number.isFinite(e.value)).sort((a,b)=>a.day.localeCompare(b.day));
 let best=null,previous=null;const changes=[];
 for(const e of sorted){if(best===null||(lower?e.value<best.value:e.value>best.value)){previous=best;best=e;changes.push({...e,previous});}}
 return {best,previous,changes,ties:best?sorted.filter(e=>e.value===best.value).map(e=>e.day):[]};
}
export function records({rows,access,reports,plan}){
 if(!can(access,'records','read'))return [];
 const data=[];
 const add=(label,entries,lower=false)=>{const r=recordSeries(entries,lower);if(r.best)data.push({label,...r})};
 const measure=(cat,key,label)=>{if(can(access,cat,'read'))add(label,validRows(rows,cat,DAYS).map(r=>({day:r.day,value:r.values[key]})))};
 if(can(access,'general','read')){
  const g=validRows(rows,'general',DAYS),dist=manualDistances(g,DAYS);
  add('Distance commune (km)',[...dist.byDay].map(([day,m])=>({day,value:m/1000})));
  measure('general','drive_min','Conduite (min)');
  if(plan)add('Activités déclarées faites',DAYS.filter(day=>plan.events.some(e=>e.date===day&&!e.id.startsWith('daymeta-')&&!e.id.startsWith('daytask-'))).map(day=>({day,value:plan.events.filter(e=>e.date===day&&e.status==='fait'&&!e.id.startsWith('daymeta-')&&!e.id.startsWith('daytask-')).length})));
 }
 for(const [k,l] of [['walk_km','Marche personnelle (km)'],['steps','Pas personnels'],['photos','Photos personnelles'],['visits','Visites personnelles'],['altitude_max_m','Altitude personnelle (m)'],['challenges','Défis personnels']])measure('personal',k,l);
 if(can(access,'reports','read')){
  const r=reports.filter(x=>x.validated&&!x.deleted);
  add('Journée la plus chaude (°C, saisie personnelle)',r.map(x=>({day:x.day,value:x.payload.temp_max_c})));
  add('Journée la plus froide (°C, saisie personnelle)',r.map(x=>({day:x.day,value:x.payload.temp_min_c})),true);
  add('Note personnelle de journée',r.map(x=>({day:x.day,value:x.payload.rating})));
 }
 return data;
}
