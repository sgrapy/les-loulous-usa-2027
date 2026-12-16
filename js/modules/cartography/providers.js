// Adaptateur unique : aucun secret ni jeton de compte n'est transmis au fournisseur.
const OFM='https://tiles.openfreemap.org/styles/';
const USGS='https://basemap.nationalmap.gov/arcgis/rest/services/';
const credit='Map services and data available from U.S. Geological Survey, National Geospatial Program.';
const raster=(service,attribution)=>Object.freeze({service,attribution:credit+' '+attribution});
export const styles=Object.freeze({
 topographic:{label:'Topographique — USGS',actual:'Topographique — USGS (USA)',provider:'USGS',raster:raster('USGSTopo','USGS The National Map; U.S. Census Bureau; USFS; Natural Earth; NOAA; U.S. Department of State HIU.')},
 road:{label:'Routière — Liberty',actual:'Routière — Liberty',provider:'OpenFreeMap',url:OFM+'liberty'},
 imagery:{label:'Vue aérienne / satellite — USA',actual:'Imagerie aérienne et satellite — USGS',provider:'USGS',raster:raster('USGSImageryOnly','USDA, USGS The National Map: Orthoimagery.')},
 relief:{label:'Relief ombré (2D) — USGS',actual:'Relief ombré (2D) — USGS',provider:'USGS',raster:raster('USGSShadedReliefOnly','USGS The National Map: 3DEP; USGS EROS: GMTED2010.')},
 minimal:{label:'Minimaliste — Positron',actual:'Minimaliste — Positron',provider:'OpenFreeMap',url:OFM+'positron'},
 bright:{label:'Claire — Bright',actual:'Claire — Bright',provider:'OpenFreeMap',url:OFM+'bright'},
 dark:{label:'Sombre — Dark',actual:'Sombre — Dark',provider:'OpenFreeMap',url:OFM+'dark'}
});
export const styleChoices=Object.entries(styles).map(([k,v])=>[k,v.label]);
export function mapStyle(id){
 const s=Object.hasOwn(styles,id)?styles[id]:styles.road;
 if(s.url)return s.url;
 return {version:8,sources:{usgs:{type:'raster',tiles:[USGS+s.raster.service+'/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:16,attribution:s.raster.attribution}},layers:[{id:'background',type:'background',paint:{'background-color':'#dce5ea'}},{id:'usgs-base',type:'raster',source:'usgs'}]};
}
export const MAPLIBRE_VERSION='5.6.0';
let loading;
function resource(tag,props){
 return new Promise((resolve,reject)=>{
  const el=document.createElement(tag);Object.assign(el,props);
  const timeout=setTimeout(()=>{el.remove();reject(new Error('Délai de chargement dépassé.'));},15000);
  el.onload=()=>{clearTimeout(timeout);resolve(el)};
  el.onerror=()=>{clearTimeout(timeout);el.remove();reject(new Error('MapLibre local absent ou inaccessible.'))};
  document.head.append(el);
 });
}
export function loadEngine(){
 if(!loading)loading=(async()=>{
  const cssUrl=new URL('../../../assets/vendor/maplibre/maplibre-gl.css',import.meta.url).href;
  const jsUrl=new URL('../../../assets/vendor/maplibre/maplibre-gl.js',import.meta.url).href;
  const css=await resource('link',{rel:'stylesheet',href:cssUrl});
  try{
   if(!globalThis.maplibregl)await resource('script',{src:jsUrl});
   if(!globalThis.maplibregl?.Map)throw new Error('Moteur non disponible.');
   return globalThis.maplibregl;
  }catch(e){css.remove();throw e}
 })().catch(e=>{loading=null;throw e});
 return loading;
}
