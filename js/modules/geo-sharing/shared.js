import {Auth} from '../../services/auth.js?v=0.6.12';
import {create} from '../../utils/dom.js?v=0.6.12';
import {normalizeProjection,STATUSES} from './model.js?v=0.6.12';
export async function readShared(isPublic=false){return normalizeProjection(await (isPublic?Auth.publicGeo():Auth.rpc('loulous_geo_visible')));}
export function drawShared(host,data){
 host.replaceChildren();
 if(data.paused){host.append(create('p','hint','Les annonces géographiques sont en pause.'));return;}
 if(!data.entries.length){host.append(create('p','hint','Aucune étape annoncée pour cette audience.'));return;}
 const items=create('div','geo-shared-grid');
 for(const item of data.entries){const c=create('article','geo-shared-card');c.append(create('span','geo-status geo-'+item.status,STATUSES[item.status]),create('strong','',item.city));items.append(c);}
 host.append(items);
}
export function initPublicGeo(){
 const host=document.getElementById('public-geo');if(!host)return;
 let generation=0;
 async function render(){const stamp=++generation;host.replaceChildren();
  try{const data=await readShared(true);if(stamp===generation)drawShared(host,data);}
  catch{if(stamp===generation)host.append(create('p','hint','Annonces momentanément indisponibles.'));}
 }
 void render();
 setInterval(()=>{if(!document.hidden)void render();},60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void render();});
 window.addEventListener('online',()=>void render());
 window.addEventListener('offline',()=>{generation++;host.replaceChildren(create('p','hint','Annonces indisponibles sans connexion.'));});
}
