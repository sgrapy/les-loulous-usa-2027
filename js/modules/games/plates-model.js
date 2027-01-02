import {PLATES} from './plates-catalog.js?v=0.9.12';
export const GROUPS=Object.freeze({US:'50 États américains',UST:'Territoires et Washington D.C.',CA:'Canada',MX:'Mexique',EX:'Plaques spéciales'});
// Carte en tuiles : disposition géographique schématique, sans frontières ni distances.
export const TILES=Object.freeze([
 ['', '', '', '', '', '', '', '', '', '', 'ME'],
 ['', '', '', '', '', '', '', '', '', 'VT','NH'],
 ['WA','ID','MT','ND','MN','WI','MI','','NY','MA','RI'],
 ['OR','NV','WY','SD','IA','IL','IN','OH','PA','NJ','CT'],
 ['CA','UT','CO','NE','MO','KY','WV','VA','MD','DE',''],
 ['', 'AZ','NM','KS','AR','TN','NC','SC','','',''],
 ['', '', '', 'OK','LA','MS','AL','GA','','',''],
 ['AK','HI','','TX','','','','FL','','','']
]);
export function normalizePlates(data){
 if(!data||!Array.isArray(data.catalog)||data.catalog.length!==PLATES.length||new Set(data.catalog.map(x=>x.code)).size!==PLATES.length)throw Error('GAME_INVALID');
 const catalog=PLATES.map(p=>{const c=data.catalog.find(x=>x.code===p.code);if(!c||c.group!==p.group||c.name!==p.name||c.short!==p.short||!Number.isInteger(c.points)||c.points<1||c.points>1000)throw Error('GAME_INVALID');return {...p,points:c.points}});
 const codes=new Set(catalog.map(x=>x.code));
 for(const k of ['mine','family'])if(!Array.isArray(data[k])||data[k].some(x=>!codes.has(x)))throw Error('GAME_INVALID');
 for(const k of ['xp','family_xp'])if(!Number.isSafeInteger(data[k])||data[k]<0)throw Error('GAME_INVALID');
 if(!Array.isArray(data.history)||!Array.isArray(data.photos))throw Error('GAME_INVALID');
 return {...data,catalog,mine:new Set(data.mine),family:new Set(data.family)};
}
export function collectionCount(catalog,found,group='US'){const list=catalog.filter(x=>x.group===group);return {total:list.length,found:list.filter(x=>found.has(x.code)).length};}
export function filteredPlates(catalog,found,{group='US',query='',filter='all'}={}){
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 return catalog.filter(p=>p.group===group&&(filter==='all'||(filter==='found'?found.has(p.code):!found.has(p.code)))&&norm(p.name+' '+p.short).includes(norm(query)));
}
export function coords(position){const {latitude,longitude,accuracy}=position?.coords||{};if(![latitude,longitude,accuracy].every(Number.isFinite)||Math.abs(latitude)>90||Math.abs(longitude)>180||accuracy<0||accuracy>100000)throw Error('GAME_INVALID');return {p_latitude:latitude,p_longitude:longitude,p_accuracy:accuracy};}
