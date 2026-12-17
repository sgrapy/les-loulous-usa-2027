import {normalizePlan} from './model.js?v=0.6.12';
const kinds=['places','stages','events'];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const map=rows=>new Map(rows.map(r=>[r.id,r]));
export function pendingChanges(base,local){
 const a=normalizePlan(base),b=normalizePlan(local),out=[];
 for(const kind of kinds){const am=map(a[kind]),bm=map(b[kind]);for(const id of new Set([...am.keys(),...bm.keys()])){
  const old=am.get(id),next=bm.get(id);if(!same(old,next))out.push({kind,id,title:next?.name||next?.title||old?.name||old?.title,type:!old?'added':!next?'deleted':'modified'});
 }}return out;
}
// Fusion à 3 versions : conserver les modifications indépendantes, demander un choix pour chaque champ concurrent.
export function mergeOffline(base,local,remote,choices={}){
 const a=normalizePlan(base),b=normalizePlan(local),c=normalizePlan(remote),document={schema_version:1,places:[],stages:[],events:[]},conflicts=[];
 function resolve(kind,id,field,title,old,left,right){
  const key=kind+':'+id+':'+field,choice=choices[key];
  if(choice!=='local'&&choice!=='server')conflicts.push({key,kind,id,field,title,base:old??null,local:left??null,server:right??null});
  return choice==='local'?left:right;
 }
 for(const kind of kinds){
  const am=map(a[kind]),bm=map(b[kind]),cm=map(c[kind]);
  for(const id of new Set([...cm.keys(),...bm.keys(),...am.keys()])){
   const old=am.get(id),left=bm.get(id),right=cm.get(id),title=left?.name||left?.title||right?.name||right?.title||old?.name||old?.title;
   let result;
   if(same(left,old))result=right;
   else if(same(right,old)||same(left,right))result=left;
   else if(!old||!left||!right)result=resolve(kind,id,'fiche',title,old,left,right);
   else{
    result={...right};
    for(const key of Object.keys(old)){
     if(same(left[key],old[key]))continue;
     result[key]=same(right[key],old[key])||same(left[key],right[key])?left[key]:resolve(kind,id,key,title,old[key],left[key],right[key]);
    }
   }
   if(result)document[kind].push(result);
  }
 }
 if(conflicts.length)return {document:null,conflicts};
 // Une fusion indépendante peut produire un lien cassé / horaires invalides : ne jamais l'enregistrer.
 return {document:normalizePlan(document),conflicts};
}
