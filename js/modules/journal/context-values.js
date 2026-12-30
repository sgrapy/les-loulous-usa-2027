import {locationOf} from '../media/photo-geo.js?v=0.8.19';
import {nearestDestination} from '../media/stickers-model.js?v=0.8.19';
import {artworkURL,ART_BY_ID} from '../media/sticker-catalog.js?v=0.8.19';
import {inspect} from '../media/exif.js?v=0.8.19';
// Codes persistants, conserver les positions.
export const cities=['Seattle','Baker City','Elko','Las Vegas','Palm Springs','San Diego','Los Angeles','Hollywood','Malibu','Santa Monica','Beverly Hills','San Francisco','Sacramento','Eureka','Eugene','Salem','Portland','Forks'];
export const states=['Washington','Oregon','Nevada','Californie','Idaho'];
export const stateIndex=[0,1,2,2,3,3,3,3,3,3,3,3,3,3,1,1,1,0];
export const skies=['Soleil','Éclaircies','Nuageux','Pluie','Orage','Brouillard','Neige','Vent'];
const origin=Date.UTC(2000,0,1),day=86400000;
export async function suggest(file){
 const {date,lat,lon}=await inspect(file),place=nearestDestination(lat,lon,20);
 return {location:locationOf({lat,lon,date}),date:date?.slice(0,10)||'',time:date?.slice(11,16)||'',city:place?.city||''};
}
export function dates(s){
 const t=Date.parse(s+'T00:00:00Z');
 if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==s||t<origin||t>=Date.UTC(2100,0,1))return [];
 const n=1+(t-Date.UTC(2027,6,7))/day;
 return [1000+(t-origin)/day,...(n>=1&&n<=22?[40000+n,40100+n]:[])];
}
export function badge(n){
 if(!Number.isInteger(n))return;
 if(n>=0&&n<cities.length)return ['ESCALE',cities[n],'#195642'];
 if(n>=50&&n<50+states.length)return ['ÉTAT',states[n-50],'#853c35'];
 if(n>=100&&n<100+skies.length)return ['MÉTÉO',skies[n-100],'#245581'];
 if(n>=130&&n<=250)return ['TEMPÉRATURE',(n-190)+' °C','#9b4826'];
 if(n>=1000&&n<37525)return ['SOUVENIR',new Date(origin+(n-1000)*day).toISOString().slice(0,10).split('-').reverse().join(' · '),'#654839'];
 if(n>=38000&&n<39440)return ['SUR PLACE',String(Math.floor((n-38000)/60)).padStart(2,'0')+' h '+String((n-38000)%60).padStart(2,'0'),'#233653'];
 if(n>40000&&n<=40022)return ['ROAD TRIP','Jour '+(n-40000)+' / 22','#75394e'];
 if(n>40100&&n<=40122)return ['JOURS ÉCOULÉS',Math.round((n-40100)/22*100)+' %','#23544e'];
 if(n>=41000&&n<=61000)return ['AU COMPTEUR',(n-41000).toLocaleString('fr-FR')+' km','#263c55'];
}
export function label(id){return ART_BY_ID[id]?.label||badge(Number(id.slice(1)))?.[1]||''}
export function source(id){
 if(artworkURL(id))return artworkURL(id);
 const [title,value,color]=badge(Number(id.slice(1)));
 const c=document.createElement('canvas');c.width=720;c.height=300;
 const g=c.getContext('2d');g.fillStyle=color;g.beginPath();g.roundRect(10,10,700,280,42);g.fill();
 g.lineWidth=12;g.strokeStyle='#fff9e6';g.stroke();g.textAlign='center';g.fillStyle='#fff9e6';
 g.font='bold 34px sans-serif';g.fillText('★   '+title+'   ★',360,87);
 g.font='bold 94px sans-serif';g.fillText(value,360,219,630);
 return c.toDataURL();
}
