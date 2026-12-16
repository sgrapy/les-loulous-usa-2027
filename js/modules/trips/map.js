import {loadEngine,styles} from '../cartography/providers.js';
import {coord} from './model.js';
export async function makeTripMap(el,onClick,alive){
 const lib=await loadEngine();if(!alive())return null;
 const map=new lib.Map({container:el,style:styles.road.url,center:[-115,39],zoom:3});let markers=[],route=null,ready=false;
 function draw(fit=true){if(!ready||!route)return;markers.forEach(m=>m.remove());markers=[];
 const line=route.result?.coordinates||[];map.getSource('trip-line').setData({type:'FeatureCollection',features:line.length>=2?[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:line}}]:[]});
 route.stops.forEach((s,i)=>{const b=document.createElement('span');b.className='trip-pin';b.textContent=String(i+1);b.title=s.name;markers.push(new lib.Marker({element:b}).setLngLat(coord(s)).addTo(map))});
 const pts=[...route.stops.map(coord),...line];if(fit&&pts.length){const bounds=new lib.LngLatBounds(pts[0],pts[0]);pts.forEach(p=>bounds.extend(p));map.fitBounds(bounds,{padding:50,maxZoom:13,duration:0});}}
 map.on('load',()=>{if(!alive())return;map.addSource('trip-line',{type:'geojson',data:{type:'FeatureCollection',features:[]}});map.addLayer({id:'trip-line',type:'line',source:'trip-line',paint:{'line-color':'#ee692a','line-width':4}});ready=true;draw()});
 map.on('click',e=>onClick(e.lngLat.lng,e.lngLat.lat));
 map.addControl(new lib.NavigationControl());
 return {update(r,fit=true){route=r;draw(fit)},remove(){markers.forEach(m=>m.remove());map.remove();}};
}
