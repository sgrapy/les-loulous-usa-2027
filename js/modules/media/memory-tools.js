import {create as el} from '../../utils/dom.js?v=0.8.21';
import {Auth} from '../../services/auth.js?v=0.8.21';
import {inspect} from './exif.js?v=0.8.21';
import {importGPX} from '../gps/formats.js?v=0.8.21';
export function nearestFix(track,date,offset){
 if(!date||!/^([+-]\d\d:\d\d|Z)$/.test(offset))return null;
 const t=Date.parse(date+offset);if(!Number.isFinite(t))return null;
 let best=null,delta=120001;
 for(const seg of track.segments)for(const f of seg){
  if(!Number.isFinite(f.t))continue;
  const dt=Math.abs(f.t-t);
  if(dt<delta){best=f;delta=dt}
 }
 return best?{lat:best.p[1],lon:best.p[0],seconds:Math.round(delta/1000)}:null;
}
export function cluster(rows,project){
 const groups=new Map();
 for(const r of rows){
  const {x,y}=project([r.lon,r.lat]),k=Math.floor(x/72)+','+Math.floor(y/72);
  if(!groups.has(k))groups.set(k,[]);
  groups.get(k).push(r);
 }
 return [...groups.values()];
}
export function pins(map,engine,rows,open){
 const groups=cluster(rows,p=>map.project(p)),markers=[];
 for(const group of groups){
  const first=group[0],position=[first.lon,first.lat],pixel=map.project(position);
  if(pixel.x< -80||pixel.y< -80||pixel.x>map.getContainer().clientWidth+80||pixel.y>map.getContainer().clientHeight+80)continue;
  const pin=el('button','memory-pin photo-pin'),img=el('img');pin.type='button';img.alt='';img.referrerPolicy='no-referrer';
  pin.append(img,el('span','',String(group.length)));
  pin.setAttribute('aria-label',group.length+' photo(s) · '+first.label);
  let i=0;
  pin.onclick=()=>{
   if(group.length>1&&map.getZoom()<16){map.easeTo({center:position,zoom:Math.min(16,map.getZoom()+3)});return}
   open(group[i++%group.length].id,false);
  };
  markers.push(new engine.Marker({element:pin}).setLngLat(position).addTo(map));
  Auth.media('read',{id:first.id,thumbnail:true}).then(x=>{if(pin.isConnected)img.src=x.url}).catch(()=>{});
 }
 return markers;
}
export function gpxForm(host,apply){
 const box=el('details','media-panel'),gpx=el('input'),jpeg=el('input'),zone=el('input'),msg=el('p');
 gpx.type=jpeg.type='file';gpx.accept='.gpx';jpeg.accept='image/jpeg';zone.placeholder='-07:00 ou +02:00';
 function field(text,i){const l=el('label','',text);l.append(i);box.append(l)}
 box.append(el('summary','','Photo sans GPS · rapprocher une trace GPX'),el('p','','Sélectionne la photo dans la liste puis indique son JPEG original et une trace horodatée. Vérifie le décalage UTC de l’appareil au moment de la photo.'));
 field('JPEG original',jpeg);field('Trace GPX',gpx);field('Décalage UTC si absent des EXIF',zone);box.append(msg);host.append(box);
 let seq=0;
 async function match(){
  const stamp=++seq,f=jpeg.files[0],track=gpx.files[0];if(!f||!track)return;
  try{
   if(track.size>2000000)throw Error();
   const m=await inspect(f),offset=zone.value.trim()||m.offset||'';
   const fix=nearestFix(importGPX(await track.text(),'car'),m.date,offset);
   if(stamp!==seq)return;
   if(!fix){msg.textContent='Vérifie l’heure et le décalage. Aucun point à moins de deux minutes.';return}
   msg.textContent='Écart de '+fix.seconds+' s. Vérifie le repère puis valide la position pour la photo sélectionnée.';
   apply(fix,m.date);
  }catch{msg.textContent='Trace invalide ou trop grande (2 Mo, 5 000 points maximum).'}
 }
 gpx.onchange=jpeg.onchange=zone.onchange=match;
}
