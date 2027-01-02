import {Auth} from '../../services/auth.js?v=0.9.11';
import {point} from './exif.js?v=0.9.11';
import {nearestDestination,DESTINATIONS} from './stickers-model.js?v=0.9.11';
export function locationOf(m){
 const p=point(m?.lat,m?.lon);
 if(!p||(!p.lat&&!p.lon))return null;
 return {...p,date:m.date||'',city:nearestDestination(p.lat,p.lon,20)?.city||'',source:'EXIF',title:'',saved:true};
}
export function geo(action,id,data={},api=Auth){
 return api.rpc('loulous_photo_map',{p_action:action,p_id:id,p_data:data});
}
export async function saveAuto(id,loc,api=Auth){
 if(loc)return geo('auto',id,loc,api);
}
export function weatherURL(p,date,now=Date.now()){
 const ms=Date.parse(date+'T00:00:00Z');
 if(!point(p?.lat,p?.lon)||!Number.isFinite(ms)||ms>now+86400000)return null;
 const old=now-ms>7*86400000;
 const query=new URLSearchParams({latitude:p.lat.toFixed(1),longitude:p.lon.toFixed(1),start_date:date,end_date:date,hourly:'temperature_2m,weather_code',timezone:'auto'});
 return (old?'https://archive-api.open-meteo.com/v1/archive':'https://api.open-meteo.com/v1/forecast')+'?'+query;
}
export async function weather(loc,date,time,city){
 const d=DESTINATIONS.find(x=>x[0]===city);
 const place=d&&(!loc||city!==loc.city)?{lat:d[2],lon:d[3]}:loc;
 const url=weatherURL(place,date);
 if(!url||!time)return null;
 const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error();
 const {hourly:h}=await res.json(),i=h.time.indexOf(date+'T'+time.slice(0,2)+':00');
 if(i<0||!Number.isFinite(h.temperature_2m[i]))return null;
 const c=h.weather_code?.[i];
 return {temp:Math.round(h.temperature_2m[i]),sky:!Number.isFinite(c)?'':c===0?'Soleil':c<3?'Éclaircies':c===3?'Nuageux':c<=48?'Brouillard':c>=95?'Orage':(c>=71&&c<=77)||c===85||c===86?'Neige':'Pluie'};
}
export async function cleanDigest(blob){
 const b=new Uint8Array(await blob.arrayBuffer()),parts=[b.slice(0,2)];
 let i=2;
 while(b[i]===255&&b[i+1]!==218){
  const n=i+2+256*b[i+2]+b[i+3];if(!Number.isFinite(n)||n<=i+2||n>b.length)break;
  if(b[i+1]!==226)parts.push(b.slice(i,n));i=n;
 }
 parts.push(b.slice(i));
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await new Blob(parts).arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
}
