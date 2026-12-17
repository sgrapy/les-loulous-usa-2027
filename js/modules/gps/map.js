import {loadEngine,mapStyle} from '../cartography/providers.js?v=0.6.12';
export async function makeGPSMap(el,alive,onError,style='road'){
 const lib=await loadEngine();if(!alive())return null;
 const map=new lib.Map({container:el,style:mapStyle(style),center:[-115,39],zoom:3});let ready=false,current=null,planned=null,track=null,marker=null;
 function update(fit=false){
  if(!ready||!alive())return;
  const features=[];
  const add=(c,kind)=>{if(c?.length>=2)features.push({type:'Feature',properties:{kind},geometry:{type:'LineString',coordinates:c}})};
  add(planned?.coordinates,'planned');for(const s of track?.segments||[])add(s.map(x=>x.p),'actual');
  map.getSource('gps-lines').setData({type:'FeatureCollection',features});
  if(current){if(!marker){const el=document.createElement('span');el.className='gps-pin';el.title='Position GPS actuelle';marker=new lib.Marker({element:el}).setLngLat(current.p).addTo(map)}else marker.setLngLat(current.p)}
  else if(marker){marker.remove();marker=null}
  if(fit){const pts=[...(planned?.coordinates||[]),...(track?.segments||[]).flatMap(s=>s.map(x=>x.p)),...(current?[current.p]:[])];if(pts.length){const bounds=new lib.LngLatBounds(pts[0],pts[0]);pts.forEach(p=>bounds.extend(p));map.fitBounds(bounds,{padding:50,maxZoom:15,duration:0})}}
 }
 map.on('load',()=>{if(!alive())return;map.addSource('gps-lines',{type:'geojson',data:{type:'FeatureCollection',features:[]}});for(const [kind,color,dash] of [['planned','#e47a25',[2,2]],['actual','#087eb5',null]])map.addLayer({id:'gps-'+kind,type:'line',source:'gps-lines',filter:['==',['get','kind'],kind],paint:{'line-color':color,'line-width':4,...(dash?{'line-dasharray':dash}:{})}});ready=true;update(true)});
 map.on('error',()=>{if(alive())onError()});
 map.addControl(new lib.NavigationControl());
 return {update(t,p,x,fit=false){track=t;planned=p;current=x;update(fit)},center(){if(current&&ready)map.easeTo({center:current.p,zoom:15,duration:0})},remove(){marker?.remove();map.remove()}};
}
