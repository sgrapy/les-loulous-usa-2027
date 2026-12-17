import {REGIONS,ZOOMS,MAX_TILES,tileRange,tileList,downloadPack,inspectPack,listPacks,deletePack,getTile,CREDIT} from './packs.js?v=0.6.12';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n};
function button(label,fn){const b=el('button',label);b.type='button';b.onclick=fn;return b;}
function select(entries,label){const s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of entries){const o=el('option',t);o.value=v;s.append(o);}return s;}
function fmt(b){return (b/1048576).toFixed(1)+' Mio'}
export function renderMapPacks(host,{download=false}={}){
 const section=el('section','','offline-map-packs'),info=el('p'),status=el('p'),list=el('div'),view=el('div','','offline-map-view'),credit=el('small',CREDIT);
 status.setAttribute('role','status');view.tabIndex=0;view.setAttribute('aria-label','Carte locale à faire défiler');
 section.append(el('h3','Cartes topographiques hors connexion'),el('p','Cartes publiques USGS uniquement. Choisis une zone et un niveau de détail. Les cartes enregistrées ne contiennent ni réservations ni positions GPS privées.'));
 const region=select(Object.entries(REGIONS).map(([v,r])=>[v,r.name]),'Zone'),zoom=select(ZOOMS.map(z=>[z,'Zoom '+z]),'Niveau de détail');zoom.value='6';
 let controller=null,stamp=0,viewStamp=0,urls=[];
 const controls=el('div','','offline-map-controls');
 const clearView=()=>{viewStamp++;for(const url of urls)URL.revokeObjectURL(url);urls=[];view.replaceChildren()};
 const stop=button('Pause',()=>controller?.abort());stop.disabled=true;
 const launch=button('Télécharger / reprendre',async()=>{
  if(controller)return;
  const r=region.value,z=Number(zoom.value);const c=new AbortController();controller=c;launch.disabled=true;stop.disabled=false;region.disabled=zoom.disabled=true;
  try{await downloadPack(r,z,{signal:c.signal,onProgress:p=>status.textContent=p.count+'/'+p.total+' tuiles · '+fmt(p.bytes)});status.textContent='Téléchargement terminé.';}
  catch(e){status.textContent=c.signal.aborted?'Téléchargement mis en pause.': 'Téléchargement interrompu : '+e.message;}
  finally{controller=null;stop.disabled=true;region.disabled=zoom.disabled=false;await estimate();await refresh();}
 });
 async function estimate(){
  const my=++stamp;
  try{const tiles=tileList(region.value,Number(zoom.value));const p=await inspectPack(region.value,Number(zoom.value));if(my!==stamp)return;
   info.textContent=tiles.length+' tuiles · '+p.count+' déjà présentes · taille réelle variable, maximum 64 Mio par pack. Privilégie le Wi-Fi.';
   launch.disabled=!!controller||!navigator.onLine||p.count===p.total;
  }catch(e){if(my!==stamp)return;info.textContent=e.message;launch.disabled=true;}
 }
 async function show(r,z){
  clearView();const my=viewStamp,range=tileRange(r,z),tiles=tileList(r,z);
  const title=el('p',REGIONS[r].name+' · zoom '+z),grid=el('div','','offline-tile-grid');
  grid.style.gridTemplateColumns='repeat('+(range.x1-range.x0+1)+', 256px)';view.append(title,grid);
  for(const t of tiles){if(my!==viewStamp||!section.isConnected)return;
   const cell=el('div','Tuile absente','offline-tile');grid.append(cell);
   const blob=await getTile(r,z,t);if(my!==viewStamp||!section.isConnected)return;
   if(blob){const url=URL.createObjectURL(blob);urls.push(url);const img=el('img');img.src=url;img.alt='';img.width=256;img.height=256;cell.replaceChildren(img);}
  }
 }
 async function refresh(){
  try{const packs=await listPacks();if(!section.isConnected)return;list.replaceChildren();
   if(!packs.length)list.append(el('p','Aucun pack téléchargé.'));
   for(const p of packs){
    const row=el('div','','offline-map-pack');row.append(el('span',REGIONS[p.region].name+' · zoom '+p.z+' · '+p.count+'/'+p.total+' · '+fmt(p.bytes)));
    row.append(button('Voir',()=>{void show(p.region,p.z).catch(e=>status.textContent=e.message)}),button('Supprimer',async()=>{if(controller){status.textContent='Mets le téléchargement en pause avant de supprimer.';return;}if(confirm('Supprimer ce pack public de cet appareil ?')){clearView();await deletePack(p.region,p.z);await refresh();if(download)await estimate();}}));list.append(row);
   }
  }catch(e){status.textContent='Stockage cartographique inaccessible : '+e.message;}
 }
 if(download){controls.append(region,zoom,launch,stop);section.append(controls,info);region.onchange=zoom.onchange=()=>void estimate();}
 section.append(status,list,view,credit);host.append(section);
 if(!('caches' in globalThis)){status.textContent='Cache local non disponible dans ce navigateur.';launch.disabled=true;return;}
 const change=()=>{if(!navigator.onLine)controller?.abort();if(download)void estimate()};
 window.addEventListener('online',change);window.addEventListener('offline',change);
 const observer=new MutationObserver(()=>{if(!section.isConnected){controller?.abort();clearView();observer.disconnect();window.removeEventListener('online',change);window.removeEventListener('offline',change)}});
 observer.observe(document.body,{childList:true,subtree:true});
 window.addEventListener('pagehide',()=>{controller?.abort();clearView()},{once:true});
 if(download)void estimate();void refresh();
}
