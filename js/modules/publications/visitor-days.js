import {DAYS} from '../preparation/model.js?v=0.8.32';
export function defaultDay(days,today){
 if(!days.length)return '';
 return days.includes(today)?today:days.filter(d=>d<=today).at(-1)||days[0];
}
export function localDay(){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
export function dayOptions(reports){
 return [...new Set([...DAYS,...reports.map(r=>r.day)])].filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
}
export function placeGroups(posts,date,now=Date.now()){
 const grouped=new Map();
 for(const post of posts||[]){
  if(post.date!==date||(post.expires_at&&!(Date.parse(post.expires_at)>now)))continue;
  const place=(post.city||'').trim()||'Lieu non renseigné';
  if(!grouped.has(place))grouped.set(place,new Map());
  for(const f of post.photos||[])if(!grouped.get(place).has(f.id))grouped.get(place).set(f.id,{...f,post:post.id});
 }
 return [...grouped].map(([place,photos])=>({place,photos:[...photos.values()]}));
}
