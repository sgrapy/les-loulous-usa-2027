import {point,distance,MODES} from '../trips/model.js?v=0.6.12';
export const MAX_POINTS=5000;
export const MAX_ACCURACY=60;
export const newTrack=(mode='car',date=new Date().toISOString().slice(0,10))=>({version:1,mode,date,segments:[]});
const num=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
export function fix(position){
 const c=position?.coords,t=position?.timestamp;
 if(!c||!point([c.longitude,c.latitude])||!num(c.latitude,-85.051129,85.051129)||!num(c.accuracy,0,100000)||!num(t,0,8640000000000000))return null;
 return {p:[c.longitude,c.latitude],t,a:c.accuracy,z:num(c.altitude,-12000,100000)?c.altitude:null,v:num(c.speed,0,400)?c.speed:null,h:num(c.heading,0,360)?c.heading:null};
}
export function validateTrack(track){
 if(track?.version!==1||!Object.hasOwn(MODES,track.mode)||typeof track.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(track.date)||!Array.isArray(track.segments)||track.segments.length>MAX_POINTS)throw Error('Trace invalide.');
 let count=0;
 for(const seg of track.segments){
  if(!Array.isArray(seg)||!seg.length)throw Error('Segment invalide.');
  let prev=null;
  for(const x of seg){
   if(++count>MAX_POINTS||!x||!point(x.p)||Math.abs(x.p[1])>85.051129||!(x.t===null||num(x.t,0,8640000000000000))||!(x.a===null||num(x.a,0,100000))||!(x.z===null||num(x.z,-12000,100000))||!(x.v===null||num(x.v,0,400))||!(x.h===null||num(x.h,0,360))||(prev!==null&&x.t!==null&&x.t<prev))throw Error('Point de trace invalide ou limite de 5 000 points.');
   if(x.t!==null)prev=x.t;
  }
 }
 return track;
}
export function countPoints(track){return track.segments.reduce((n,s)=>n+s.length,0)}
// N'ajoute aucun pont à une pause ou à une interruption GPS prolongée.
export function appendFix(track,x,newSegment=false){
 if(!x||x.a>MAX_ACCURACY)return 'accuracy';
 if(countPoints(track)>=MAX_POINTS)return 'full';
 const seg=track.segments.at(-1),last=seg?.at(-1);
 if(last?.t!==null&&last&&x.t<=last.t)return 'old';
 if(!last||newSegment||last.t===null||x.t-last.t>120000){track.segments.push([x]);return 'added'}
 const dt=(x.t-last.t)/1000,d=distance(last.p,x.p),threshold=track.mode==='walk'?5:10;
 if(dt<5||d<Math.max(threshold,Math.min(x.a,last.a)/2))return 'filtered';
 // Exclut les sauts manifestement incohérents en voiture/marche.
 if((track.mode==='walk'&&d/dt>12)||(track.mode==='car'&&d/dt>80))return 'jump';
 seg.push(x);return 'added';
}
export function metrics(track){
 let meters=0,seconds=0,ascent=0,hasTime=false,hasElevation=false,maxSpeed=null,unknownTime=false;
 for(const seg of track.segments){
  for(let i=0;i<seg.length;i++){const x=seg[i],p=seg[i-1];
   if(x.v!==null)maxSpeed=Math.max(maxSpeed??0,x.v);
   if(!p)continue;
   meters+=distance(p.p,x.p);
   if(x.t!==null&&p.t!==null&&x.t>p.t){seconds+=(x.t-p.t)/1000;hasTime=true}else unknownTime=true;
   if(x.z!==null&&p.z!==null){ascent+=Math.max(0,x.z-p.z);hasElevation=true}
  }
 }
 return {meters,seconds:hasTime&&!unknownTime?seconds:null,ascent:hasElevation?ascent:null,maxSpeed,points:countPoints(track)};
}
// Distance locale à une polyligne (approximation équirectangulaire, pour l'écart proche).
export function deviation(p,line){
 if(!point(p)||!Array.isArray(line)||line.length<2)return null;
 const wrap=n=>((n+180)%360+360)%360-180,scale=111195*Math.cos(p[1]*Math.PI/180);
 const xy=q=>[wrap(q[0]-p[0])*scale,(q[1]-p[1])*111195];
 let best=Infinity;
 for(let i=1;i<line.length;i++){
  const a=xy(line[i-1]),b=xy(line[i]),dx=b[0]-a[0],dy=b[1]-a[1];
  if(Math.abs(wrap(line[i][0]-line[i-1][0]))>5) {best=Math.min(best,distance(p,line[i-1]),distance(p,line[i]));continue}
  const k=dx||dy?Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/(dx*dx+dy*dy))):0;
  best=Math.min(best,Math.hypot(a[0]+k*dx,a[1]+k*dy));
 }
 return best;
}
export function compare(track,result){
 const m=metrics(track);
 if(!result||!m.points)return null;
 return {planned:result.distance_m,actual:m.meters,delta:m.meters-result.distance_m,plannedSeconds:result.duration_s,actualSeconds:m.seconds};
}
