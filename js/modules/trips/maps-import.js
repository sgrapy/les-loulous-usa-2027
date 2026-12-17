import {point,coord} from './model.js?v=0.6.12';
const hostOK=h=>/^(?:www\.|maps\.)?google\.(?:com|fr|co\.uk|ca|de|es|it|be|ch)$/.test(h);
const clean=s=>s.trim().replace(/\s+/g,' ');
const canonical=s=>clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const decode=s=>decodeURIComponent(s.replace(/\+/g,' '));
export function parseMapsURL(raw){
 if(typeof raw!=='string'||raw.length>12000)throw Error('Lien trop long.');
 let u;try{u=new URL(raw.trim())}catch{throw Error('Colle une adresse Google Maps complète.')}
 if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Lien HTTPS Google Maps attendu.');
 if(['maps.app.goo.gl','goo.gl'].includes(u.hostname))throw Error('Lien raccourci : ouvre-le dans Google Maps, puis copie l’adresse complète depuis la barre du navigateur.');
 if(!hostOK(u.hostname)||!(u.pathname.startsWith('/maps/dir')||u.hostname.startsWith('maps.')&&u.pathname.startsWith('/dir')))throw Error('Lien Google Maps d’itinéraire attendu, pas une fiche de lieu.');
 let names=[],mode=u.searchParams.get('travelmode');
 if(u.searchParams.has('origin')||u.searchParams.has('destination')){
  if(!u.searchParams.get('origin')||!u.searchParams.get('destination'))throw Error('Le départ et l’arrivée doivent être précisés.');
  names=[u.searchParams.get('origin'),...(u.searchParams.get('waypoints')||'').split('|').filter(Boolean),u.searchParams.get('destination')];
 }else{
  const path=u.pathname.split('/dir/')[1];if(path===undefined)throw Error('Aucun trajet dans ce lien.');
  for(const segment of path.split('/')){
   if(segment.startsWith('@')||segment.startsWith('data=')||segment.startsWith('!'))break;
   if(!segment){if(!names.length)throw Error('Le départ doit être précisé (pas « Ma position »).');continue}
   names.push(decode(segment));
  }
 }
 if(names.length<2||names.length>15)throw Error('Le lien doit contenir 2 à 15 étapes. Divise la boucle en plusieurs journées.');
 names=names.map(s=>clean(s));if(names.some(s=>!s||s.length>240||/[\x00-\x1f]/.test(s)))throw Error('Étape illisible ou trop longue.');
 // Les paramètres @ et data= décrivent entre autres la vue et des identifiants internes : jamais lus comme trace.
 const stops=names.map(name=>{
  const m=name.match(/^([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/);
  let coordinates=null;if(m){coordinates=[Number(m[2]),Number(m[1])];if(!point(coordinates))throw Error('Coordonnées hors limites.');}
  return {name,coordinates};
 });
 return {stops,mode:({driving:'car',walking:'walk',transit:'transit',flying:'air'})[mode]||null};
}
export function localCandidates(name,places){
 const needle=canonical(name),out=[];
 for(const p of places||[]){
  if(!point(coord(p)))continue;
  const labels=[p.name,p.city,[p.city,p.state].filter(Boolean).join(' '),p.address,[p.address,p.city,p.state].filter(Boolean).join(' ')].filter(Boolean).map(canonical);
  const variants=[needle,needle.replace(/ (usa|united states|etats unis)$/,'')];
  if(variants.some(s=>s&&labels.includes(s)))out.push(p);
 }
 // Ne pas choisir arbitrairement entre plusieurs POI d'une ville.
 return out;
}
