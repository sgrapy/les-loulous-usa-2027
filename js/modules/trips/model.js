import {DAYS,dayItems,duration} from '../preparation/model.js?v=0.6.12';
export const MODES={car:'Voiture',walk:'Marche',air:'Avion',train:'Train',ferry:'Bateau / ferry',transit:'Transports en commun'};
export const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
export const empty=()=>({schema_version:1,routes:[]});
export const newRoute=()=>({id:crypto.randomUUID(),name:'Nouvel itinéraire',date:DAYS[0],mode:'car',preference:'fastest',avoid:[],stops:[],departure:'08:00',visit_min:0,break_min:0,result:null});
export const coord=s=>[s.longitude,s.latitude];
// L'accès routier est distinct du lieu ; la marche part du lieu lui-même.
export const routeCoord=(s,mode)=>mode==='car'&&s.access?coord(s.access):coord(s);
export function accessData(p,source,label=''){
 if(!point(p)||!['manual','parking','snap'].includes(source)||typeof label!=='string'||label.length>120)throw Error('Accès routier invalide.');
 return {longitude:p[0],latitude:p[1],source,label};
}
export function normalizeProposals(stops,rows){
 if(!Array.isArray(rows)||rows.length!==stops.length)throw Error('Réponse de recherche des accès incorrecte.');
 return rows.map((v,i)=>{
  if(v===null)return null;
  if(!v||!point(v.coordinates)||typeof v.name!=='string'||v.name.length>120||!Number.isFinite(v.distance_m)||v.distance_m<0||v.distance_m>1000)throw Error('Proposition d’accès incorrecte.');
  // Recalcul indépendant de la distance indicative ; jamais une durée de marche.
  return {...accessData(v.coordinates,'snap',v.name),distance_m:Math.round(distance(coord(stops[i]),v.coordinates))};
 });
}
export function distance(a,b){const rad=Math.PI/180, dl=(b[0]-a[0])*rad,dp=(b[1]-a[1])*rad;const h=Math.sin(dp/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(dl/2)**2;return 6371000*2*Math.asin(Math.sqrt(Math.min(1,h)))}
export function lineDistance(c){return c.slice(1).reduce((n,p,i)=>n+distance(c[i],p),0)}
export function simplify(c){if(c.length<=3000)return c;return Array.from({length:3000},(_,i)=>c[Math.round(i*(c.length-1)/2999)])}
export function resultFromLine(c,source='imported'){
 if(!Array.isArray(c)||c.length<2||c.length>100000||!c.every(point))throw Error('Trace invalide ou trop volumineuse.');
 return {source,coordinates:simplify(c),distance_m:Math.round(lineDistance(c)),duration_s:null,segments:[],simplified:c.length>3000};
}
export function normalize(doc){
 if(doc?.schema_version!==1||!Array.isArray(doc.routes)||doc.routes.length>25)throw Error('Document itinéraires invalide (25 maximum).');
 const ids=new Set();
 for(const r of doc.routes){
  if(typeof r.id!=='string'||!/^[a-z0-9_-]{1,64}$/.test(r.id)||ids.has(r.id)||typeof r.name!=='string'||!r.name.trim()||r.name.length>120||!DAYS.includes(r.date)||!Object.hasOwn(MODES,r.mode)||!['fastest','shortest'].includes(r.preference)||!Array.isArray(r.avoid)||r.avoid.some(x=>!['highways','tollways','ferries'].includes(x))||!Array.isArray(r.stops)||r.stops.length>15||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(r.departure)||![r.visit_min,r.break_min].every(x=>Number.isInteger(x)&&x>=0&&x<=1440))throw Error('Itinéraire invalide : vérifie les champs et les 15 étapes maximum.');
  ids.add(r.id);
  for(const s of r.stops){if(typeof s.name!=='string'||!s.name.trim()||s.name.length>120||!point(coord(s)))throw Error('Étape invalide.');
   if(s.access!==undefined){const a=s.access;if(!a||Object.keys(a).length!==4||!Object.hasOwn(a,'latitude')||!Object.hasOwn(a,'longitude')||!Object.hasOwn(a,'source')||!Object.hasOwn(a,'label'))throw Error('Accès routier invalide.');accessData(coord(a),a.source,a.label);}
  }
  if(r.result!==null){const x=r.result;if(!['ors','imported','direct'].includes(x.source)||!Array.isArray(x.coordinates)||x.coordinates.length<2||x.coordinates.length>3000||!x.coordinates.every(point)||!Number.isFinite(x.distance_m)||x.distance_m<0||!(x.duration_s===null||Number.isFinite(x.duration_s)&&x.duration_s>=0)||!Array.isArray(x.segments)||x.segments.length>14||x.segments.some(s=>![s.distance_m,s.duration_s].every(n=>Number.isFinite(n)&&n>=0))||typeof x.simplified!=='boolean')throw Error('Trace invalide.');}
 }
 if(new TextEncoder().encode(JSON.stringify(doc)).length>1800000)throw Error('Document trop volumineux.');
 return doc;
}
export function fromDay(plan,date){const events=dayItems(plan,date).filter(e=>e.status!=='annule'&&!e.id?.startsWith('daymeta-')&&!e.id?.startsWith('daytask-'));let missing=0;const stops=[];for(const e of events){const p=plan.places.find(p=>p.id===e.place_id);if(!p||!point(coord(p))){missing++;continue}if(stops.length&&JSON.stringify(coord(stops.at(-1)))===JSON.stringify(coord(p)))continue;stops.push({name:p.name,longitude:p.longitude,latitude:p.latitude})}return {stops,missing,visit_min:events.reduce((a,e)=>a+(duration(e)||0),0)}}
export function stats(r){const x=r.result;if(!x)return null;const drive=x.duration_s===null?null:Math.ceil(x.duration_s/60);return {km:x.distance_m/1000,miles:x.distance_m/1609.344,travel:drive,total:drive===null?null:drive+r.visit_min+r.break_min,driveAlert:r.mode==='car'&&drive!==null&&drive>360,dayAlert:drive!==null&&drive+r.visit_min+r.break_min>720}}
