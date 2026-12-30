import {FIELDS,parseValues} from '../statistics/daily-model.js?v=0.8.12';
export const METRICS=Object.fromEntries(FIELDS.personal.map(([key,label])=>[key,label]));
export const GOALS=['steps','walk_km','walk_min'];
export const sum=values=>values.length?values.reduce((a,b)=>a+b,0):null;
export function summarize(rows,dates,key){
 if(!Object.hasOwn(METRICS,key))throw Error('Indicateur inconnu.');
 const known=rows.filter(r=>dates.includes(r.day)&&Number.isFinite(r.values?.[key])).map(r=>({day:r.day,value:r.values[key]}));
 return {value:known.length?(key==='altitude_max_m'?Math.max(...known.map(r=>r.value)):sum(known.map(r=>r.value))):null,days:known.length,record:known.length?[...known].sort((a,b)=>b.value-a.value||a.day.localeCompare(b.day))[0]:null};
}
export function familySummary(rows,dates,key){
 const groups=new Map();
 for(const r of rows){if(!dates.includes(r.day)||!Number.isFinite(r.values?.[key]))continue;const g=groups.get(r.member)||{member:r.member,name:r.name,color:r.color,ranking:r.ranking===true,rows:[]};g.rows.push(r);groups.set(r.member,g)}
 const people=[...groups.values()].map(({rows,...g})=>({...g,...summarize(rows,dates,key)})).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
 const values=people.map(p=>p.value);
 // Moyenne des totaux personnels connus, pas de personnes sans relevé ; couverture affichée.
 const average=values.length?sum(values)/values.length:null;
 // Classement comparable uniquement si tous les jours sélectionnés sont renseignés.
 const ranked=people.filter(p=>p.ranking&&p.days===dates.length&&dates.length>0).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name,'fr'));
 return {people,average,ranked:ranked.length>=2?ranked.map((p,i)=>({...p,rank:ranked.findIndex(q=>q.value===p.value)+1})):[]};
}
export function goalProgress(rows,dates,key,goal){
 if(!GOALS.includes(key)||!Number.isFinite(goal)||goal<=0)return null;
 const known=rows.filter(r=>dates.includes(r.day)&&Number.isFinite(r.values?.[key]));
 return {met:known.filter(r=>r.values[key]>=goal).length,known:known.length,total:dates.length};
}
export function parsePreferences(fields,ranking,color,goals){
 if(!Array.isArray(fields)||new Set(fields).size!==fields.length||fields.some(k=>!Object.hasOwn(METRICS,k))||typeof ranking!=='boolean'||!/^#[0-9a-f]{6}$/i.test(color)||Object.keys(goals).some(k=>!GOALS.includes(k)))throw Error('Préférences invalides.');
 const parsed=Object.fromEntries(Object.entries(goals).filter(([,v])=>String(v).trim()!==''));
 const valid=Object.keys(parsed).length?parseValues('personal',parsed):{};
 if(Object.values(valid).some(v=>v<=0))throw Error('Un objectif doit être supérieur à zéro ou laissé vide.');
 return {p_fields:fields,p_ranking:ranking,p_color:color.toLowerCase(),p_goals:valid};
}
export const format=v=>v===null||v===undefined?'—':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(v);
