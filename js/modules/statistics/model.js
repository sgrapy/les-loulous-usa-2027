import {DAYS,duration,dateNow} from '../preparation/model.js?v=0.8.12';
export const periods=[['all','Voyage complet'],['today','Aujourd’hui'],['week1','6–12 juillet'],['week2','13–19 juillet'],['week3','20–26 juillet'],['week4','27–31 juillet'],...DAYS.map(d=>[d,d.slice(8)+' juillet'])];
export const initialPeriod=(today=dateNow())=>DAYS.includes(today)?today:'all';
export function datesFor(period,today=dateNow()){
 if(period==='all')return DAYS;
 if(period==='today')return DAYS.filter(d=>d===today);
 if(/^week[1-4]$/.test(period)){const i=(Number(period.at(-1))-1)*7;return DAYS.slice(i,i+7)}
 return DAYS.filter(d=>d===period);
}
export function groupsFor(routes){const groups=new Map();for(const r of routes||[]){if(!groups.has(r.date))groups.set(r.date,[]);groups.get(r.date).push(r)}return groups}
export function defaultSelections(routes){return new Map([...groupsFor(routes)].map(([d,rs])=>[d,rs.length===1&&rs[0].result?rs[0].id:'']))}
const sumKnown=xs=>{const values=xs.filter(x=>x!==null);return values.length?values.reduce((a,b)=>a+b,0):null};
export function buildStats({plan=null,routes=null,selection=new Map(),dates=DAYS,mode='all'}){
 const groups=groupsFor(routes);
 const days=dates.map(date=>{
  const choices=groups.get(date)||[],route=choices.find(r=>r.id===selection.get(date))||null;
  const result=route&&(mode==='all'||mode===route.mode)?route.result:null;
  const events=plan?plan.events.filter(e=>e.date===date&&!e.id.startsWith('daymeta-')&&!e.id.startsWith('daytask-')):null;
  const active=events?.filter(e=>e.status!=='annule');
  return {date,choices,route,result,meters:result&&result.source!=='direct'?result.distance_m:null,
   direct:result?.source==='direct'?result.distance_m:null,
   seconds:result&&result.source!=='direct'?result.duration_s:null,
   planned:active?.length??null,done:active?.filter(e=>e.status==='fait').length??null,
   cancelled:events?.filter(e=>e.status==='annule').length??null,
   scheduledMinutes:active?sumKnown(active.map(duration)):null,
   untimed:active?.filter(e=>duration(e)===null).length??null};
 });
 const total=key=>sumKnown(days.map(d=>d[key]));
 const modes={};
 for(const d of days)if(d.meters!==null){const m=modes[d.route.mode]??={meters:0,seconds:0,knownDurations:0,days:0};m.meters+=d.meters;m.days++;if(d.seconds!==null){m.seconds+=d.seconds;m.knownDurations++}}
 for(const m of Object.values(modes))if(!m.knownDurations)m.seconds=null;
 return {days,meters:total('meters'),direct:total('direct'),seconds:total('seconds'),planned:total('planned'),done:total('done'),cancelled:total('cancelled'),scheduledMinutes:total('scheduledMinutes'),
  knownDays:days.filter(d=>d.meters!==null).length,knownDurations:days.filter(d=>d.seconds!==null).length,unresolved:days.filter(d=>d.choices.length>1&&!d.route).length,modes,actualMeters:null,actualSeconds:null};
}
const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});
export const distanceLabel=(m,unit='both')=>m===null?'—':unit==='mi'?fmt.format(m/1609.344)+' mi':fmt.format(m/1000)+' km'+(unit==='both'?' · '+fmt.format(m/1609.344)+' mi':'');
export const timeLabel=s=>s===null?'—':Math.floor(s/3600)+' h '+Math.floor(s%3600/60)+' min';
