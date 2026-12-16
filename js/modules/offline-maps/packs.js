// Fonds publics USGS seulement. Aucun jeton ni donnée du carnet.
export const REGIONS={
 west:{name:'La grande boucle',bounds:[-125.3,32.2,-114.4,48.5]},
 northwest:{name:'Seattle · Forks · Portland',bounds:[-125,44.7,-121.4,48.8]},
 inland:{name:'Baker City · Elko',bounds:[-119.2,40,-114.7,45.4]},
 desert:{name:'Las Vegas · Palm Springs',bounds:[-117.3,33.2,-114.3,37]},
 socal:{name:'Los Angeles · San Diego',bounds:[-119,32.4,-116.6,34.8]},
 bay:{name:'San Francisco · Sacramento',bounds:[-123.1,37.2,-120.9,39.1]},
 coast:{name:'Eureka · Eugene',bounds:[-125,40.3,-122.1,44.6]}
};
export const ZOOMS=[5,6,7,8,9,10];
export const MAX_TILES=180,MAX_BYTES=64*1024*1024;
const prefix='loulous-usa-map-pack:'+new URL('../../../',import.meta.url).pathname+':';
const endpoint='https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/';
export const CREDIT='Map services and data available from U.S. Geological Survey, National Geospatial Program.';
export function tileRange(region,z){
 if(!Object.hasOwn(REGIONS,region)||!ZOOMS.includes(z))throw Error('Zone ou zoom incorrect.');
 const [w,s,e,n]=REGIONS[region].bounds,N=2**z;
 const x=lon=>Math.floor((lon+180)/360*N),y=lat=>Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*N);
 return {x0:x(w),x1:x(e),y0:y(n),y1:y(s),z};
}
export function tileList(region,z){
 const r=tileRange(region,z),count=(r.x1-r.x0+1)*(r.y1-r.y0+1);
 if(count>MAX_TILES)throw Error('Zone trop grande pour ce zoom : '+count+' tuiles. Réduis le zoom ou choisis une zone plus petite.');
 const tiles=[];for(let y=r.y0;y<=r.y1;y++)for(let x=r.x0;x<=r.x1;x++)tiles.push({x,y,url:endpoint+z+'/'+y+'/'+x});return tiles;
}
const name=(region,z)=>prefix+region+'-'+z;
const check=(region,z)=>{tileList(region,z);return name(region,z)};
export async function inspectPack(region,z){
 const key=check(region,z),tiles=tileList(region,z);
 if(!(await caches.has(key)))return {count:0,total:tiles.length,bytes:0};
 const cache=await caches.open(key);let count=0,bytes=0;
 for(const t of tiles){const resp=await cache.match(t.url);if(resp){count++;bytes+=Number(resp.headers.get('x-tile-size'))||0;}}
 return {count,total:tiles.length,bytes};
}
export async function getTile(region,z,tile){
 const key=check(region,z);if(!(await caches.has(key)))return null;
 const response=await (await caches.open(key)).match(tile.url);
 return response?response.blob():null;
}
export async function deletePack(region,z){return caches.delete(check(region,z))}
export async function downloadPack(region,z,{signal,onProgress=()=>{},fetcher=fetch}={}){
 const key=check(region,z),tiles=tileList(region,z),cache=await caches.open(key);
 let {count,bytes}=await inspectPack(region,z);
 onProgress({count,total:tiles.length,bytes});
 for(const t of tiles){
  signal?.throwIfAborted();if(await cache.match(t.url))continue;
  const response=await fetcher(t.url,{mode:'cors',credentials:'omit',signal,referrerPolicy:'no-referrer'});
  if(!response.ok||!/^image\/(png|jpeg|webp)$/i.test(response.headers.get('content-type')?.split(';')[0]||''))throw Error('Tuile USGS inaccessible (HTTP '+response.status+'). Reprends plus tard.');
  const blob=await response.blob();signal?.throwIfAborted();
  if(!blob.size||blob.size>2*1024*1024||bytes+blob.size>MAX_BYTES)throw Error('Limite de 64 Mio par zone et niveau atteinte.');
  await cache.put(t.url,new Response(blob,{headers:{'Content-Type':blob.type,'X-Tile-Size':String(blob.size)}}));
  bytes+=blob.size;count++;onProgress({count,total:tiles.length,bytes});
  // Séquentiel : limite la charge du fournisseur.
 }
 return {count,total:tiles.length,bytes};
}
export async function listPacks(){
 const keys=await caches.keys(),packs=[];
 for(const region of Object.keys(REGIONS))for(const z of ZOOMS)if(keys.includes(name(region,z)))packs.push({region,z,...await inspectPack(region,z)});
 return packs;
}
