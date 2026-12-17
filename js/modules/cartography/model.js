import {PUBLIC_ROUTE} from '../../components/public-route.js?v=0.6.12';
import {matchesPlace,POI_GLYPHS,customGlyph} from '../preparation/poi.js?v=0.6.12';
import { CATEGORIES, PRIORITIES, STATUSES } from '../preparation/model.js?v=0.6.12';

export const DESTINATIONS=Object.freeze([
 {id:'public-seattle',name:'Seattle',city:'Seattle',state:'WA',latitude:47.6062,longitude:-122.3321},
 {id:'public-las-vegas',name:'Las Vegas',city:'Las Vegas',state:'NV',latitude:36.1699,longitude:-115.1398},
 {id:'public-los-angeles',name:'Los Angeles',city:'Los Angeles',state:'CA',latitude:34.0522,longitude:-118.2437},
 {id:'public-san-francisco',name:'San Francisco',city:'San Francisco',state:'CA',latitude:37.7749,longitude:-122.4194}
].map(x=>Object.freeze({...x,kind:'destination',approximate:true,events:[]})));
const normal=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const stateAliases={wa:['wa','washington'],nv:['nv','nevada'],ca:['ca','californie','california'],or:['or','oregon'],ut:['ut','utah']};
const cities=[...PUBLIC_ROUTE.map(([city,state,longitude,latitude])=>({city,state,longitude,latitude})),...DESTINATIONS,{city:'Baker City',state:'OR',latitude:44.7749,longitude:-117.8344},{city:'Elko',state:'NV',latitude:40.8324,longitude:-115.7631},{city:'Portland',state:'OR',latitude:45.5152,longitude:-122.6784},{city:'Salt Lake City',state:'UT',latitude:40.7608,longitude:-111.8910}];
export const validPoint=x=>typeof x.latitude==='number'&&Number.isFinite(x.latitude)&&Math.abs(x.latitude)<=85.051129&&typeof x.longitude==='number'&&Number.isFinite(x.longitude)&&Math.abs(x.longitude)<=180;
export function stagePoint(stage){
 const city=cities.find(c=>normal(c.city)===normal(stage.city)&&stateAliases[normal(c.state)]?.includes(normal(stage.state)));
 return city?{latitude:city.latitude,longitude:city.longitude,approximate:true}:{latitude:null,longitude:null,approximate:false};
}
export function makeRecords(plan,traveler){
 if(!traveler)return DESTINATIONS.map(x=>({...x,events:[]}));
 if(!plan)return [];
 return [
  ...plan.stages.map(s=>({...s,...stagePoint(s),kind:'stage',events:plan.events.filter(e=>e.stage_id===s.id)})),
  ...plan.places.map(p=>({...p,kind:'place',approximate:false,events:plan.events.filter(e=>e.place_id===p.id)}))
 ];
}
export function filterRecords(records,f={}){
 const q=normal(f.search);
 return records.filter(r=>{
  if(f.kind&&r.kind!==f.kind&&!(f.kind==='place'&&r.kind==='guide')&&!(f.kind==='stage'&&r.kind==='city'))return false;
  if(f.category&&r.category!==f.category)return false;
  if(f.priority&&r.priority!==f.priority)return false;
  if(f.visitStatus&&r.visit_status!==f.visitStatus)return false;
  if(f.favorite&&r.favorite!=='oui')return false;
  if(f.status&&!r.events.some(e=>e.status===f.status&&(!f.day||e.date===f.day)&&(!f.stage||e.stage_id===f.stage)))return false;
  if(f.day&&!(r.kind==='stage'?r.start_date<=f.day&&r.end_date>=f.day:r.events.some(e=>e.date===f.day&&(!f.stage||e.stage_id===f.stage))))return false;
  if(f.stage&&!(r.kind==='stage'?r.id===f.stage:r.events.some(e=>e.stage_id===f.stage&&(!f.day||e.date===f.day))))return false;
  return !q||matchesPlace(r,q)||normal(PRIORITIES[r.priority]).includes(q);
 });
}
export const recordKey=r=>r.kind+':'+r.id;
export const kindLabel=r=>r.kind==='city'?'Ville':r.kind==='guide'?'Incontournable · '+(CATEGORIES[r.category]||'Lieu'):r.kind==='shared'?'Ville annoncée':r.kind==='destination'?'Destination publique':r.kind==='stage'?'Étape':CATEGORIES[r.category]||'Lieu';
export const glyph=r=>r.kind==='city'?'◆':r.kind==='stage'?'◆':r.kind==='shared'?'★':r.kind==='destination'?'★':(customGlyph(r)||POI_GLYPHS[r.category]||'•');
export { CATEGORIES, PRIORITIES, STATUSES };
