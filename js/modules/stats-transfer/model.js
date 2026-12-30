import {DAYS} from '../preparation/model.js?v=0.8.12';
import {FIELDS,can,parseValues} from '../statistics/daily-model.js?v=0.8.12';
export const CATS=['general','personal','vehicle','finance','fuel','parking','reports'];
export const exportable=access=>CATS.filter(c=>can(access,c,'read')&&can(access,c,'export'));
export const rowKey=(day,category)=>day+'|'+category;
const rights=['read','create','update','delete','export'];
const sources=['manual','json','csv','watch','gpx','gps','odometer'];
export function validateProjection(p){
 if(!p||typeof p.owner!=='string'||!p.owner||!DAYS.includes(p.from)||!DAYS.includes(p.to)||p.from>p.to||!p.permissions||typeof p.permissions!=='object'||!Array.isArray(p.daily)||!Array.isArray(p.reports)||!Array.isArray(p.transport)||typeof p.generated_at!=='string')throw Error('Copie de statistiques invalide.');
 const cats=Object.keys(p.permissions);if(!cats.length||cats.some(c=>!CATS.includes(c)||!Array.isArray(p.permissions[c])||!p.permissions[c].every(x=>rights.includes(x))||!exportable(p.permissions).includes(c)))throw Error('Droits de copie invalides.');
 const within=d=>DAYS.includes(d)&&d>=p.from&&d<=p.to;
 const keys=new Set();
 for(const r of p.daily){if(!within(r.day)||!Object.hasOwn(FIELDS,r.category)||!cats.includes(r.category)||!Number.isInteger(r.revision)||r.revision<1||typeof r.deleted!=='boolean'||typeof r.validated!=='boolean'||keys.has(rowKey(r.day,r.category)))throw Error('Relevé invalide.');keys.add(rowKey(r.day,r.category));if(!r.deleted)parseValues(r.category,r.values);}
 if(p.reports.some(r=>!cats.includes('reports')||!within(r.day)||typeof r.payload?.title!=='string'))throw Error('Bilan invalide.');
 if(p.transport.some(r=>!cats.includes(r.category)||r.day!==null&&!within(r.day)||!r.payload||['latitude','longitude','ref'].some(k=>Object.hasOwn(r.payload,k))))throw Error('Registre invalide.');
 return p;
}
export function createDraft(projection,now=Date.now()){return {type:'loulous-stats-v1',created:now,expires:now+7*86400000,projection:validateProjection(projection),pending:[]}}
export function validateDraft(d){
 if(d?.type!=='loulous-stats-v1'||!Number.isFinite(d.created)||d.expires!==d.created+7*86400000||!Array.isArray(d.pending))throw Error('Coffre de statistiques invalide.');
 const p=validateProjection(d.projection),seen=new Set();
 for(const x of d.pending){const k=rowKey(x.day,x.category);if(seen.has(k)||!DAYS.includes(x.day)||x.day<p.from||x.day>p.to||!exportable(p.permissions).includes(x.category)||!Object.hasOwn(FIELDS,x.category)||!Number.isInteger(x.baseRevision)||x.baseRevision<0||typeof x.validated!=='boolean')throw Error('Modification en attente invalide.');seen.add(k);parseValues(x.category,x.values);if(Object.keys(x.values).some(k=>!sources.includes(x.sources?.[k])))throw Error('Provenance invalide.')}
 return d;
}
export function queueEdit(d,day,category,raw,validated){
 validateDraft(d);const p=d.projection;if(day<p.from||day>p.to||!DAYS.includes(day)||!exportable(p.permissions).includes(category)||!Object.hasOwn(FIELDS,category))throw Error('Catégorie ou journée indisponible.');
 const base=p.daily.find(r=>r.day===day&&r.category===category),prev=d.pending.find(r=>r.day===day&&r.category===category);
 if(!can(p.permissions,category,base&&!base.deleted?'update':'create'))throw Error('Modification non autorisée dans la copie.');
 const values=parseValues(category,raw),src={};for(const k of Object.keys(values)){src[k]=values[k]===(prev||base)?.values?.[k]&&sources.includes((prev||base)?.sources?.[k])?(prev||base).sources[k]:'manual'}
 const item={day,category,baseRevision:prev?.baseRevision??base?.revision??0,values,sources:src,validated:!!validated};
 return {...d,pending:[...d.pending.filter(r=>rowKey(r.day,r.category)!==rowKey(day,category)),item]};
}
const equal=(a,b)=>{const norm=x=>JSON.stringify(Object.entries(x||{}).sort(([a],[b])=>a.localeCompare(b)));return norm(a)===norm(b)};
export function syncStatus(item,projection){
 const r=projection.daily.find(x=>x.day===item.day&&x.category===item.category);
 if(!exportable(projection.permissions).includes(item.category))return {status:'denied',remote:null};
 const revision=r?.revision||0;
 if(revision>item.baseRevision&&!r.deleted&&r.validated===item.validated&&equal(r.values,item.values)&&equal(r.sources,item.sources))return {status:'confirmed',remote:r};
 if(!can(projection.permissions,item.category,r&&!r.deleted?'update':'create'))return {status:'denied',remote:r};
 return {status:revision===item.baseRevision?'ready':'conflict',remote:r||null};
}
export function discard(d,item){return {...d,pending:d.pending.filter(x=>rowKey(x.day,x.category)!==rowKey(item.day,item.category))}}
export function rebase(d,item,remote){return {...d,pending:d.pending.map(x=>rowKey(x.day,x.category)===rowKey(item.day,item.category)?{...x,baseRevision:remote?.revision||0}:x)}}
