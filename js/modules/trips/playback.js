import {distance,point} from './model.js?v=0.6.12';
// Interpolation sur la longueur géométrique du tracé, non sur la vitesse réelle.
export function makeTimeline(coordinates){
 if(!Array.isArray(coordinates)||coordinates.length<2||!coordinates.every(point))return null;
 const cumulative=[0];for(let i=1;i<coordinates.length;i++)cumulative.push(cumulative[i-1]+distance(coordinates[i-1],coordinates[i]));
 const total=cumulative.at(-1);if(total<=0)return null;
 return {total,at(progress){
  const t=Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0)),d=t*total;
  if(t===0)return [...coordinates[0]];if(t===1)return [...coordinates.at(-1)];
  let lo=1,hi=cumulative.length-1;
  while(lo<hi){const m=(lo+hi)>>1;if(cumulative[m]<d)lo=m+1;else hi=m}
  const a=coordinates[lo-1],b=coordinates[lo],len=cumulative[lo]-cumulative[lo-1],f=len?(d-cumulative[lo-1])/len:0;
  // Passage à travers l'antiméridien par le côté court.
  const delta=((b[0]-a[0]+540)%360)-180;
  return [((a[0]+f*delta+540)%360)-180,a[1]+f*(b[1]-a[1])];
 }};
}
export const VEHICLES={car:'🚗',walk:'🚶',air:'✈',train:'🚆',ferry:'⛴',transit:'🚌'};
export function normalizeTripPrefs(p){
 return {style:['topographic','road','imagery','relief','minimal','bright','dark'].includes(p?.style)?p.style:'topographic',color:/^#[0-9a-f]{6}$/i.test(p?.color||'')?p.color:'#ee692a',width:[3,5,8].includes(p?.width)?p.width:5,pattern:p?.pattern==='dash'?'dash':'solid',opacity:[0.5,0.75,1].includes(p?.opacity)?p.opacity:1,vehicle:['auto','dot','car','walk','air','train','ferry','transit'].includes(p?.vehicle)?p.vehicle:'auto'};
}
const key=id=>'loulous.trip.visual.v1.'+id;
export function readTripPrefs(id){try{return normalizeTripPrefs(JSON.parse(localStorage.getItem(key(id))||'null'))}catch{return normalizeTripPrefs(null)}}
export function saveTripPrefs(id,p){try{localStorage.setItem(key(id),JSON.stringify(normalizeTripPrefs(p)));return true}catch{return false}}
