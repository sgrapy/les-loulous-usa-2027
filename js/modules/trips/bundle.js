import {normalize,routeCoord} from './model.js?v=0.6.12';
import {calculateByLegs} from './long-route.js?v=0.6.12';
const keys=(obj,expected)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===expected.length&&expected.every(k=>Object.hasOwn(obj,k));
export function readDraftBundle(text){
 if(typeof text!=='string'||text.length>200000)throw Error('Fichier de brouillons trop volumineux.');
 const doc=JSON.parse(text);
 if(!keys(doc,['schema_version','routes'])||!Array.isArray(doc.routes)||!doc.routes.length||doc.routes.length>25)throw Error('Fichier de brouillons invalide.');
 for(const r of doc.routes){
  if(!keys(r,['id','name','date','mode','preference','avoid','stops','departure','visit_min','break_min','result'])||r.result!==null||!Array.isArray(r.stops)||r.stops.length<2||!r.stops.every(s=>keys(s,['name','latitude','longitude'])))throw Error('Seuls les brouillons de trajets sans tracé ni accès sont acceptés.');
 }
 return normalize(doc);
}
export function mergeDrafts(doc,incoming){
 const ids=new Set(doc.routes.map(r=>r.id)),added=incoming.routes.filter(r=>!ids.has(r.id));
 return {document:normalize({...doc,routes:[...doc.routes,...added]}),added,skipped:incoming.routes.length-added.length};
}
export function pendingUSARoutes(doc){return doc.routes.filter(r=>r.id.startsWith('usa27-route-')&&r.result===null&&['car','walk'].includes(r.mode)&&r.stops.length>=2).sort((a,b)=>a.date.localeCompare(b.date));}
export async function calculateBatch(routes,call,{alive=()=>true,onProgress=()=>{},pause=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const completed=[],failed=[];
 for(let i=0;i<routes.length;i++){
  if(!alive())break;
  const r=routes[i];onProgress(i+1,routes.length,r.name);
  try{
   const result=await calculateByLegs({coordinates:r.stops.map(s=>routeCoord(s,r.mode)),mode:r.mode,preference:r.preference,avoid:r.avoid},call,{alive,pause});
   const trial={...r,result};normalize({schema_version:1,routes:[trial]});completed.push(trial);
  }catch(e){if(!alive())break;failed.push({name:r.name,message:e.message});if(['ROUTE_LIMIT','ORS_NOT_CONFIGURED','ORS_KEY_REJECTED','ACCESS_DENIED'].includes(e.code))break;}
  if(i<routes.length-1)await pause(3300);
 }
 return {completed,failed};
}
