// Catalogue éditorial public : repères touristiques approximatifs, jamais des accès routiers.
import {PUBLIC_ROUTE} from '../../components/public-route.js?v=0.6.12';
import {normalizeRecord} from '../preparation/model.js?v=0.6.12';
export const CITY_LIST=PUBLIC_ROUTE.filter((c,i,a)=>a.findIndex(x=>x[0]===c[0])===i);
export const CITY_ROUTES=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8,9],[9,10],[10,11,12],[12,13],[13,14]].map((indices,i)=>({id:'route:'+i,cities:indices.map(n=>PUBLIC_ROUTE[n]),name:indices.map(n=>PUBLIC_ROUTE[n][0]).join(' → ')}));
const rows=[
[0,'space-needle','Space Needle','monument',47.6205,-122.3493,'Tour emblématique et panorama sur Seattle.','https://visitseattle.org/things-to-do/sightseeing/'],
[0,'pike-place','Pike Place Market','shopping',47.6095,-122.3417,'Marché historique et promenade dans les étals.','https://visitseattle.org/things-to-do/sightseeing/'],
[0,'kerry-park','Kerry Park','point_vue',47.6295,-122.3599,'Vue panoramique sur la skyline.','https://visitseattle.org/things-to-do/sightseeing/'],
[0,'flight','Museum of Flight','musee',47.5188,-122.2964,'Collection aéronautique et spatiale.','https://www.museumofflight.org/'],
[0,'chihuly','Chihuly Garden and Glass','musee',47.6201,-122.3505,'Art du verre et jardin près de la Space Needle.','https://visitseattle.org/things-to-do/sightseeing/'],
[1,'oregon-trail','Oregon Trail Interpretive Center','historique',44.814608,-117.72884,'Musée et traces de la piste historique des pionniers.','https://www.blm.gov/visit/national-historic-oregon-trail-interpretive-center'],
[1,'baker-downtown','Historic Downtown Baker City','historique',44.7750,-117.8305,'Architecture de la fin du XIXe siècle et promenade dans Main Street.','https://traveloregon.com/things-to-do/oregon-attractions/shopping/historic-downtown-baker-city/'],
[2,'folklife','Western Folklife Center','musee',40.8322,-115.7618,'Culture et traditions de l’Ouest américain.','https://www.elkonevada.com/area-attractions'],
[2,'lamoille','Lamoille Canyon','nature',40.616,-115.377,'Excursion vers les Ruby Mountains ; prévoir un détour.','https://www.ndow.org/nevadawildlifediscoverytrail/lamoille-canyon-recreation-area/'],
[3,'bellagio','Fontaines du Bellagio','loisir',36.1127,-115.1741,'Spectacle de fontaines sur le Strip.','https://bellagio.mgmresorts.com/'],
[3,'vegas-sign','Welcome to Fabulous Las Vegas','photo',36.082,-115.1728,'Panneau emblématique pour une photo souvenir.','https://www.visitlasvegas.com/'],
[3,'fremont','Fremont Street Experience','loisir',36.1708,-115.1440,'Promenade dans le centre historique de Las Vegas.','https://vegasexperience.com/'],
[3,'neon','Neon Museum','musee',36.1779,-115.1359,'Enseignes lumineuses historiques.','https://neonmuseum.org/'],
[3,'hoover','Hoover Dam','monument',36.0156,-114.7378,'Barrage sur le Colorado ; excursion hors de la ville.','https://www.usbr.gov/lc/hooverdam/'],
[3,'red-rock','Red Rock Canyon','nature',36.135,-115.427,'Paysages désertiques à l’ouest de Las Vegas.','https://www.blm.gov/visit/red-rock-canyon'],
[4,'tramway','Palm Springs Aerial Tramway – station basse','loisir',33.8375,-116.6144,'Téléphérique des montagnes de San Jacinto.','https://pstramway.com/'],
[4,'indian-canyons','Indian Canyons','nature',33.738,-116.541,'Oasis et randonnées ; accès et chaleur à vérifier.','https://www.indian-canyons.com/'],
[4,'joshua-tree','Joshua Tree – West Entrance','parc_national',34.092,-116.266,'Parc désertique, excursion facultative.','https://www.nps.gov/jotr/'],
[4,'palm-downtown','Palm Canyon Drive','shopping',33.824,-116.547,'Promenade au centre de Palm Springs.','https://visitpalmsprings.com/'],
[5,'balboa','Balboa Park','monument',32.731,-117.151,'Parc culturel, jardins et musées.','https://balboapark.org/'],
[5,'midway','USS Midway Museum','musee',32.7137,-117.1751,'Porte-avions musée sur le front de mer.','https://www.midway.org/'],
[5,'la-jolla','La Jolla Cove','plage',32.8505,-117.2723,'Côte rocheuse et observation de la faune à distance.','https://www.sandiego.org/'],
[5,'coronado','Coronado Beach','plage',32.680,-117.179,'Grande plage et vue sur le célèbre hôtel.','https://www.sandiego.org/'],
[5,'old-town-sd','Old Town San Diego','historique',32.754,-117.197,'Quartier historique et patrimoine californien.','https://www.parks.ca.gov/'],
[6,'griffith','Griffith Observatory','point_vue',34.1184,-118.3004,'Vue sur la ville et le Hollywood Sign.','https://www.discoverlosangeles.com/discover-la-your-way-hollywood-and-griffith-park'],
[6,'hollywood-sign','Hollywood Sign','monument',34.1341,-118.3215,'Repère du panneau, pas un accès routier.','https://www.hollywoodsign.org/'],
[6,'walk-fame','Hollywood Walk of Fame','tournage',34.1016,-118.3408,'Boulevard des étoiles du cinéma.','https://walkoffame.com/'],
[6,'santa-monica','Santa Monica Pier','gta_v',34.0094,-118.4973,'Jetée réelle et ambiance côtière évoquant GTA V.','https://www.santamonicapier.org/'],
[6,'venice','Venice Beach','gta_v',33.9850,-118.4695,'Promenade, skatepark et ambiance de bord de mer.','https://www.discoverlosangeles.com/'],
[6,'warner','Warner Bros. Studio Tour','tournage',34.1494,-118.3360,'Studios à Burbank ; vérifier les réservations.','https://www.wbstudiotour.com/'],
[6,'malibu','Malibu Pier','plage',34.0376,-118.6780,'Excursion sur la côte au nord-ouest de Los Angeles.','https://www.parks.ca.gov/'],
[7,'golden-gate','Golden Gate Bridge','monument',37.8199,-122.4783,'Pont emblématique ; traversée ou points de vue.','https://www.goldengate.org/'],
[7,'alcatraz','Alcatraz Island','historique',37.8267,-122.4230,'Ancienne prison insulaire ; accès en bateau.','https://www.nps.gov/alca/'],
[7,'pier39','Pier 39 / Fisherman’s Wharf','loisir',37.8087,-122.4098,'Quais animés et front de mer.','https://www.sftravel.com/neighborhoods/fishermans-wharf'],
[7,'lombard','Lombard Street','insolite',37.8021,-122.4187,'Rue sinueuse emblématique.','https://www.sftravel.com/'],
[7,'chinatown','Chinatown – Dragon Gate','culture',37.7907,-122.4056,'Quartier historique et culturel.','https://www.sftravel.com/'],
[7,'twin-peaks','Twin Peaks','point_vue',37.7544,-122.4477,'Vue panoramique sur San Francisco.','https://sfrecpark.org/'],
[8,'old-sacramento','Old Sacramento Waterfront','historique',38.5838,-121.5055,'Quartier historique près du fleuve.','https://www.oldsacramento.com/'],
[8,'capitol-ca','California State Capitol','monument',38.5766,-121.4933,'Siège du gouvernement californien.','https://capitolmuseum.ca.gov/'],
[9,'carson','Carson Mansion – extérieur','historique',40.8051,-124.1601,'Architecture victorienne ; bâtiment privé, observation depuis la rue.','https://www.visitcalifornia.com/places-to-visit/eureka/'],
[9,'old-eureka','Old Town Eureka','historique',40.8045,-124.1671,'Promenade dans le quartier victorien.','https://www.visitcalifornia.com/places-to-visit/eureka/'],
[9,'sequoia-park','Sequoia Park','nature',40.7743,-124.1431,'Parc urbain boisé de séquoias.','https://www.visitcalifornia.com/places-to-visit/eureka/'],
[9,'redwood','Redwood National and State Parks – Kuchel Visitor Center','parc_national',41.288,-124.090,'Point d’information pour explorer les séquoias côtiers.','https://www.nps.gov/redw/'],
[10,'skinner','Skinner Butte Park','point_vue',44.0607,-123.0940,'Parc historique au bord de la Willamette.','https://www.eugene-or.gov/Facilities/Facility/Details/Skinner-Butte-Park-55'],
[10,'hendricks','Hendricks Park','nature',44.0335,-123.0546,'Parc boisé et jardin.','https://www.eugene-or.gov/'],
[11,'salem-capitol','Oregon State Capitol','monument',44.9386,-123.0303,'Capitole de l’Oregon ; accès à vérifier.','https://www.oregonlegislature.gov/'],
[11,'salem-river','Riverfront Park','nature',44.9427,-123.0455,'Pause au bord de la Willamette.','https://www.cityofsalem.net/'],
[12,'rose','International Rose Test Garden','nature',45.5190,-122.7068,'Jardin de roses dans Washington Park.','https://www.portland.gov/parks/washington-park-international-rose-test-garden'],
[12,'pittock','Pittock Mansion','monument',45.5253,-122.7163,'Maison historique et panorama.','https://pittockmansion.org/'],
[12,'powell','Powell’s City of Books','shopping',45.5231,-122.6813,'Grande librairie indépendante.','https://www.travelportland.com/attractions/powells/h_88/h_680/'],
[12,'multnomah','Multnomah Falls','nature',45.5762,-122.1158,'Cascade dans la Columbia River Gorge ; détour facultatif.','https://www.fs.usda.gov/'],
[13,'forks-visitor','Forks Visitor Information Center','twilight',47.9408,-124.3944,'Point de départ pour les lieux Twilight et informations locales.','https://forkswa.com/plan-your-visit/'],
[13,'rialto','Rialto Beach','plage',47.9217,-124.6384,'Plage sauvage de la péninsule Olympique.','https://www.nps.gov/olym/'],
[13,'hoh','Hoh Rain Forest – Visitor Center','parc_national',47.8608,-123.9345,'Forêt pluviale ; vérifier l’accès et les conditions.','https://www.nps.gov/olym/'],
[13,'la-push','La Push – First Beach','twilight',47.904,-124.630,'Côte de la nation Quileute et univers Twilight ; respecter les règles locales.','https://forkswa.com/plan-your-visit/']
];
export const GUIDE=rows.map(([i,id,name,category,latitude,longitude,description,url])=>normalizeRecord('places',{id:'guide-'+id,name,city:PUBLIC_ROUTE[i][0],state:PUBLIC_ROUTE[i][1],category,latitude,longitude,description,url,priority:'incontournable',practical:'Repère indicatif, vérifier accès, horaires, tarifs et réservation avant juillet 2027.'}));
export const cityRecord=c=>({id:'city-'+c[0].toLowerCase().replace(/ /g,'-'),name:c[0],city:c[0],state:c[1],longitude:c[2],latitude:c[3],kind:'city',events:[],approximate:true});
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export const samePlace=(a,b)=>a.id===b.id||(norm(a.name)===norm(b.name)&&norm(a.city)===norm(b.city));
export function guideRecords(places=[]){return GUIDE.filter(g=>!places.some(p=>samePlace(p,g))).map(p=>({...p,kind:'guide',events:[],approximate:true}));}
export const isCity=(r,c)=>norm(r.city)===norm(c[0]);
const closeToCity=(p,c)=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.hypot((p.latitude-c[3])*111.195,(p.longitude-c[2])*111.195*Math.cos(c[3]*Math.PI/180))<=30;
// Match all required cities in order, not just endpoints; prefer the road geometry.
export function routeMatch(group,routes=[]){
 const cities=group.cities;
 function matches(r){
  if(r.mode&&r.mode!=='car'||r.stops?.length<cities.length||!r.stops?.length)return false;
  const stops=r.stops;
  if(!closeToCity(stops[0],cities[0])||!closeToCity(stops.at(-1),cities.at(-1)))return false;
  let i=1;for(const c of cities.slice(1,-1)){while(i<stops.length-1&&!closeToCity(stops[i],c))i++;if(i>=stops.length-1)return false;i++;}
  return true;
 }
 return routes.filter(matches).sort((a,b)=>Number(!!b.result&&b.result.source!=='direct')-Number(!!a.result&&a.result.source!=='direct')||String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')))[0]||null;
}
export function routeLine(group,routes=[]){
 const r=routeMatch(group,routes);if(r?.result?.source!=='direct'&&r?.result?.coordinates?.length>1)return {line:r.result.coordinates,actual:true,route:r};
 return {line:r?.stops?.length>=2?r.stops.map(s=>{const p=r.mode==='car'&&s.access?s.access:s;return [p.longitude,p.latitude]}):group.cities.map(c=>[c[2],c[3]]),actual:false,route:r};
}
// Local equirectangular approximation, distance from point to polyline, NOT driving detour.
export function corridorKm(p,line){if(!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude)||!line?.length)return Infinity;let min=Infinity;const scale=Math.cos(p.latitude*Math.PI/180)*111.195;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],x=(a[0]-p.longitude)*scale,y=(a[1]-p.latitude)*111.195,dx=(b[0]-a[0])*scale,dy=(b[1]-a[1])*111.195,t=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));min=Math.min(min,Math.hypot(x+t*dx,y+t*dy));}return min;}
export function nearbyPlaces(records,line,radius=20){return records.filter(p=>!['city','stage','destination'].includes(p.kind)).map(p=>({p,km:corridorKm(p,line)})).filter(x=>x.km<=radius).sort((a,b)=>a.km-b.km);}
