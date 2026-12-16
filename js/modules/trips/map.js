import {loadEngine,styles} from '../cartography/providers.js';
import {coord,point} from './model.js';
export async function makeTripMap(el,onClick,alive){
 const lib=await loadEngine();if(!alive())return null;
 const map=new lib.Map({container:el,style:styles.road.url,center:[-115,39],zoom:3});let markers=[],route=null,ready=false,proposals=new Map(),walk=null;
 function feature(c,kind){return {type:'Feature',properties:{kind},geometry:{type:'LineString',coordinates:c}}}
 function marker(p,cls,text,title){const b=document.createElement('span');b.className=cls;b.textContent=text;b.title=title;markers.push(new lib.Marker({element:b}).setLngLat(p).addTo(map))}
 function draw(fit=true){if(!ready||!route)return;markers.forEach(m=>m.remove());markers=[];
 const line=route.result?.coordinates||[],features=line.length>=2?[feature(line,'route')]:[],pts=[...line];
 route.stops.forEach((s,i)=>{
  const p=coord(s);pts.push(p);marker(p,'trip-pin',String(i+1),s.name);
  if(s.access&&route.mode==='car'){const a=coord(s.access);pts.push(a);features.push(feature([p,a],'link'));marker(a,'trip-pin trip-access-pin','A'+(i+1),'Accès routier : '+s.name)}
  const proposed=proposals.get(s);if(proposed&&route.mode==='car'){const a=coord(proposed);pts.push(a);features.push(feature([p,a],'proposal'));marker(a,'trip-pin trip-proposed-pin','?'+(i+1),'Proposition — non enregistrée')}
 });
 if(walk?.coordinates?.length>=2&&walk.coordinates.every(point)){features.push(feature(walk.coordinates,'walk'));pts.push(...walk.coordinates)}
 map.getSource('trip-line').setData({type:'FeatureCollection',features});
 if(fit&&pts.length){const bounds=new lib.LngLatBounds(pts[0],pts[0]);pts.forEach(p=>bounds.extend(p));map.fitBounds(bounds,{padding:50,maxZoom:14,duration:0});}}
 map.on('load',()=>{if(!alive())return;map.addSource('trip-line',{type:'geojson',data:{type:'FeatureCollection',features:[]}});for(const [id,color,width,dash] of [['route','#ee692a',4,null],['link','#a36422',2,[2,2]],['proposal','#8857ac',3,[1,2]],['walk','#16834f',4,[3,1]]])map.addLayer({id:'trip-'+id,type:'line',source:'trip-line',filter:['==',['get','kind'],id],paint:{'line-color':color,'line-width':width,...(dash?{'line-dasharray':dash}:{})}});ready=true;draw()});
 map.on('click',e=>onClick(e.lngLat.lng,e.lngLat.lat));
 map.addControl(new lib.NavigationControl());
 return {update(r,fit=true,p=new Map(),w=null){route=r;proposals=p;walk=w;draw(fit)},remove(){markers.forEach(m=>m.remove());map.remove();}};
}
