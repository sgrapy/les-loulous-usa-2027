import {distance,lineDistance,routeCoord,point} from '../trips/model.js?v=0.6.12';
import {DAYS,dayItems,dateNow} from '../preparation/model.js?v=0.6.12';
import {isProgramEvent,isDayTask} from '../preparation/daily.js?v=0.6.12';
export function mapPoint(lngLat){
 if(!lngLat||!Number.isFinite(lngLat.lng)||!Number.isFinite(lngLat.lat)||Math.abs(lngLat.lat)>85.051129)return null;
 return [Number((((lngLat.lng+180)%360+360)%360-180).toFixed(6)),Number(lngLat.lat.toFixed(6))];
}
export function measure(points){if(!Array.isArray(points)||points.length!==2||!points.every(point))return null;return distance(points[0],points[1]);}
export function initialDay(plan,requested,today=dateNow()){
 if(DAYS.includes(requested))return requested;
 if(DAYS.includes(today))return today;
 return DAYS.find(d=>plan?.stages?.some(s=>s.start_date<=d&&s.end_date>=d)||plan?.events?.some(e=>e.date===d))||DAYS[0];
}
export function daySummary(plan,date){
 const rows=plan?dayItems(plan,date):[],program=rows.filter(isProgramEvent),active=program.filter(e=>e.status!=='annule');
 const tasks=rows.filter(isDayTask).filter(e=>e.status!=='annule');
 return {program,done:active.filter(e=>e.status==='fait').length,total:active.length,taskDone:tasks.filter(e=>e.status==='fait').length,taskTotal:tasks.length,next:active.find(e=>e.status!=='fait')||null};
}
export function routeGeometry(route){
 const recorded=route?.result?.source!=='direct'&&route?.result?.coordinates?.length>=2;
 const line=recorded?route.result.coordinates:(route?.stops||[]).map(s=>routeCoord(s,route.mode));
 return {line,actual:!!recorded,distance:recorded?route.result.distance_m:null,geometryDistance:line.length>=2?lineDistance(line):null};
}
