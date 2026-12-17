import {loadEngine,mapStyle} from '../cartography/providers.js?v=0.6.12';
import {coord,point} from './model.js?v=0.6.12';
import {VEHICLES,normalizeTripPrefs} from './playback.js?v=0.6.12';
export async function makeTripMap(el,onClick,alive,initial,onError=()=>{},onMove=()=>false){
 const lib=await loadEngine();if(!alive())return null;
 let prefs=normalizeTripPrefs(initial),styleId=prefs.style;
 const map=new lib.Map({container:el,style:mapStyle(styleId),center:[-115,39],zoom:3});let timer=null;let markers=[],route=null,ready=false,proposals=new Map(),walk=null,variants=[],vehicle=null,position=null,closed=false,previewMarker=null;
 function feature(c,kind){return {type:'Feature',properties:{kind},geometry:{type:'LineString',coordinates:c}}}
 function marker(p,cls,text,title,index=null){const b=document.createElement('span');b.className=cls;b.textContent=text;b.title=title;const source=route;
  const m=new lib.Marker({element:b,draggable:index!==null}).setLngLat(p).addTo(map);markers.push(m);
  if(index!==null)m.on('dragend',()=>{if(closed||source!==route)return;const q=m.getLngLat(),coords=[((q.lng+180)%360+360)%360-180,q.lat];if(!point(coords)||!onMove(index,coords))m.setLngLat(p);});
 }
 function draw(fit=true){if(!ready||!route||closed)return;markers.forEach(m=>m.remove());markers=[];
 const line=route.result?.coordinates||[],features=line.length>=2?[feature(line,'route')]:[],pts=[...line];
 for(const r of variants){const c=r.result?.coordinates;if(c?.length>=2){features.push(feature(c,'variant'));pts.push(...c)}}
 route.stops.forEach((s,i)=>{
  const p=coord(s);pts.push(p);marker(p,'trip-pin trip-draggable-pin',route.stops.length===2?(i?'B':'A'):String(i+1),s.name+' · glisser pour déplacer',i);
  if(s.access&&route.mode==='car'){const a=coord(s.access);pts.push(a);features.push(feature([p,a],'link'));marker(a,'trip-pin trip-access-pin','A'+(i+1),'Accès routier : '+s.name)}
  const proposed=proposals.get(s);if(proposed&&route.mode==='car'){const a=coord(proposed);pts.push(a);features.push(feature([p,a],'proposal'));marker(a,'trip-pin trip-proposed-pin','?'+(i+1),'Proposition — non enregistrée')}
 });
 if(walk?.coordinates?.length>=2&&walk.coordinates.every(point)){features.push(feature(walk.coordinates,'walk'));pts.push(...walk.coordinates)}
 map.getSource('trip-line').setData({type:'FeatureCollection',features});
 if(fit&&pts.length){const bounds=new lib.LngLatBounds(pts[0],pts[0]);pts.forEach(p=>bounds.extend(p));map.fitBounds(bounds,{padding:50,maxZoom:14,duration:0});}
 renderVehicle(false);
 }
 function renderVehicle(follow){
  if(!ready||closed)return;
  if(!position){vehicle?.remove();vehicle=null;return}
  if(!vehicle){const b=document.createElement('span');b.className='trip-vehicle';b.title='Simulation du trajet';b.textContent=prefs.vehicle==='dot'?'●':VEHICLES[prefs.vehicle==='auto'?route?.mode:prefs.vehicle]||'●';vehicle=new lib.Marker({element:b}).setLngLat(position).addTo(map)}else vehicle.setLngLat(position);
  if(follow)map.easeTo({center:position,duration:0});
 }
 function waitStyle(){clearTimeout(timer);timer=setTimeout(()=>{if(alive()&&!closed&&!ready)onError()},25000)}
 waitStyle();
 function install(){
  if(!alive()||closed||ready)return;
  map.addSource('trip-line',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  for(const [id,color,width,dash] of [['variant','#69778b',3,[2,2]],['route',prefs.color,prefs.width,prefs.pattern==='dash'?[2,2]:null],['link','#a36422',2,[2,2]],['proposal','#8857ac',3,[1,2]],['walk','#16834f',4,[3,1]]])map.addLayer({id:'trip-'+id,type:'line',source:'trip-line',filter:['==',['get','kind'],id],paint:{'line-color':color,'line-width':width,...(id==='route'?{'line-opacity':prefs.opacity}:{}),...(dash?{'line-dasharray':dash}:{})}});
  clearTimeout(timer);ready=true;draw(false);
 }
 map.on('load',()=>{install();draw(true)});map.on('style.load',install);
 map.on('error',()=>{if(alive()&&!closed)onError()});
 map.on('click',e=>onClick(e.lngLat.lng,e.lngLat.lat));
 map.addControl(new lib.NavigationControl());
 return {update(r,fit=true,p=new Map(),w=null,v=[]){if(route?.id!==r?.id||route?.mode!==r?.mode){vehicle?.remove();vehicle=null;}route=r;proposals=p;walk=w;variants=v;draw(fit)},
  visual(next){prefs=normalizeTripPrefs(next);vehicle?.remove();vehicle=null;
   if(styleId!==prefs.style){styleId=prefs.style;ready=false;waitStyle();map.setStyle(mapStyle(styleId));return}
   if(ready){for(const [k,v] of [['line-color',prefs.color],['line-width',prefs.width],['line-opacity',prefs.opacity],['line-dasharray',prefs.pattern==='dash'?[2,2]:null]])map.setPaintProperty('trip-route',k,v);renderVehicle(false);}
  },
  position(p,follow=false){position=p;renderVehicle(follow)},
  preview(p){previewMarker?.remove();previewMarker=null;if(p&&!closed){const e=document.createElement('span');e.className='trip-pin trip-quick-pin';e.textContent='A';e.title='Départ provisoire';previewMarker=new lib.Marker({element:e}).setLngLat(p).addTo(map);}},
  fit(){draw(true)},
  remove(){closed=true;clearTimeout(timer);markers.forEach(m=>m.remove());vehicle?.remove();previewMarker?.remove();map.remove();}
 };
}
