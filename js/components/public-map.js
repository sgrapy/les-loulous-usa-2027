import {PUBLIC_ROUTE} from './public-route.js?v=0.6.12';
import {loadEngine,mapStyle} from '../modules/cartography/providers.js?v=0.6.12';
let teardown=()=>{};
export function disposePublicMap(){teardown();}
export function initPublicMap(){
 const open=document.getElementById('public-map-open'),canvas=document.getElementById('public-map-canvas'),image=document.getElementById('public-map-image'),status=document.getElementById('public-map-status');
 if(!open||!canvas||!image||!status)return;
 let map=null,markers=[],token=0,active=false,timer=null;
 function close(message=''){
  token++;active=false;clearTimeout(timer);for(const m of markers)m.remove();markers=[];
  map?.remove();map=null;canvas.hidden=true;image.hidden=false;open.disabled=false;open.textContent='Afficher la carte interactive';status.textContent=message;
 }
 teardown=()=>{if(active)close();};
 open.onclick=async()=>{
  if(active){close();return;}active=true;const id=++token;open.disabled=true;status.textContent='Chargement du fond topographique USGS…';
  try{
   const lib=await loadEngine();if(id!==token)return;
   canvas.hidden=false;image.hidden=true;
   map=new lib.Map({container:canvas,style:mapStyle('topographic'),center:[-120,40],zoom:3.7,attributionControl:true});
   const instance=map;
   timer=setTimeout(()=>{if(id===token)close('Fond externe indisponible : aperçu local affiché.')},15000);
   instance.on('load',()=>{
    if(id!==token)return;clearTimeout(timer);
    try{
     instance.addSource('public-loop',{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:PUBLIC_ROUTE.map(r=>r.slice(2))}}});
     instance.addLayer({id:'public-loop-halo',type:'line',source:'public-loop',paint:{'line-color':'#fff','line-width':6}});
     instance.addLayer({id:'public-loop-line',type:'line',source:'public-loop',paint:{'line-color':'#216e70','line-width':3,'line-dasharray':[2,1]}});
     for(const [city,,lon,lat] of PUBLIC_ROUTE.slice(0,-1)){const pin=document.createElement('span');pin.className='public-map-pin';pin.textContent=city;markers.push(new lib.Marker({element:pin}).setLngLat([lon,lat]).addTo(instance));}
     instance.addControl(new lib.NavigationControl(),'top-right');
     instance.fitBounds([[-124.39,32.71],[-115.13,47.96]],{padding:48,duration:0});
     status.textContent='Centres-villes et liaisons indicatives · fond USGS.';open.disabled=false;open.textContent='Revenir à la carte illustrée';
    }catch{close('Carte interactive inaccessible. Aperçu local disponible.');}
   });
   instance.on('error',()=>{if(id===token)close('Le fond cartographique n’est pas accessible. Aperçu local affiché.');});
  }catch{if(id===token)close('Moteur cartographique indisponible. Aperçu local affiché.');}
 };
 window.addEventListener('pagehide',()=>close());
}
