import {PUBLIC_ROUTE} from '../../components/public-route.js?v=0.9.11';
// Only manually announced city statuses. Never infer that a GPS track is recorded.
export function visitorSegments(shared){
 const visited=new Set(shared.filter(r=>r.statuses.includes('visited')).map(r=>r.city));
 return PUBLIC_ROUTE.slice(1).map((b,i)=>{
  const a=PUBLIC_ROUTE[i];
  const both=i!==PUBLIC_ROUTE.length-2&&visited.has(a[0])&&visited.has(b[0]);
  return {type:'Feature',properties:{actual:both},geometry:{type:'LineString',coordinates:[a.slice(2),b.slice(2)]}};
 });
}
export function segmentScope(features,cities){
 if(!cities)return features;
 return features.filter(f=>f.geometry.coordinates.every(([x,y])=>PUBLIC_ROUTE.some(c=>cities.includes(c[0])&&x===c[2]&&y===c[3])));
}
