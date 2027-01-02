import {mountPanorama} from '../media/panorama.js?v=0.9.12';
import {pinChoice,pinSettings} from '../media/pin-choice.js?v=0.9.12';
import {DESTINATIONS} from '../media/stickers-model.js?v=0.9.12';
import {decorate} from '../journal/layers.js?v=0.9.12';
import {Auth} from '../../services/auth.js?v=0.9.12';
import {create as el} from '../../utils/dom.js?v=0.9.12';

export function rows(data,privateMode,now=Date.now()){
 const all=new Map();
 function city(name){
  const key=String(name||'').split(',')[0].trim().toLowerCase();
  const c=DESTINATIONS.find(([s])=>s.toLowerCase()===key);
  return c?{point:[c[3],c[2]],label:c[0]+' · centre-ville',precision:'city',place:c[0]}:{label:name?'Ville publiée : '+name+' · sans repère':'Localisation non partagée'};
 }
 for(const p of data.shared||[]){
  if(p.expires_at&&!(Date.parse(p.expires_at)>now))continue;
  for(const f of p.photos||[]){
   const pin=data.pins?.[f.id];
   const precise=Number.isFinite(pin?.lat)&&Number.isFinite(pin?.lon)&&Math.abs(pin.lat)<=90&&Math.abs(pin.lon)<=180;
   const loc=data.geo_enabled===false?{label:'Partage géographique suspendu'}:precise?{point:[pin.lon,pin.lat],label:pin.precision==='city'?pin.city+' · centre-ville':'Lieu précis autorisé',precision:pin.precision==='city'?'city':'exact',...(pin.city?{place:pin.city}:{})}:data.geo_enabled===undefined?city(p.city):{label:p.city?'Ville publiée : '+p.city+' · sans repère':'Localisation non partagée'};
   if(!all.has(f.id)||(!all.get(f.id).point&&loc.point))
    all.set(f.id,{id:f.id,post:p.id,date:p.date,place:p.city,sticker:f.sticker,...loc});
  }
 }
 if(privateMode)for(const [id,p] of Object.entries(data.own||{})){
  if(Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180)
   all.set(id,{...all.get(id),id,own:true,point:[p.lon,p.lat],precision:'exact',label:'Ma photo · position enregistrée',saved:p.saved!==false,place:p.city||all.get(id)?.place});
  else if(!all.get(id)?.point)all.set(id,{...all.get(id),id,own:true,...city(p.city)});
 }
 return [...all.values()];
}
export function photoLayer(toolbar,uid,privateMode,allowed,context={},navigate=null){
 const key='map.photos.'+uid+'.'+privateMode;
 const label=el('label','mp-toggle'),toggle=el('input'),count=el('span','','Photos');
 toggle.type='checkbox';toggle.checked=true;
 try{toggle.checked=localStorage.getItem(key)!=='0'}catch{}
 if(context.post||context.place)toggle.checked=true;
 label.append(toggle,count);
 const browse=el('button','btn outline','Voir les photos'),fit=el('button','btn outline','Cadrer les photos');
 browse.hidden=fit.hidden=true;
 toolbar.append(label,browse,fit);
 if(privateMode)toolbar.append(pinSettings(()=>void load()));
 let pending=0,queue=[];
 function pump(){
  while(pending<5&&queue.length){
   const [host,f]=queue.shift();if(!host.isConnected)continue;
   pending++;image(host,f,true).finally(()=>{pending--;pump()});
  }
 }
 let map,lib,pins=[],items=[],dialog,timer,epoch=0,scope=null;
 const shown=()=>scope?items.filter(f=>scope.some(c=>String(f.place||'').split(',')[0].trim().toLowerCase()===c.toLowerCase())):items;
 const enabled=()=>map&&toggle.checked&&allowed();
 function clear(){queue=[];pins.forEach(p=>p.remove());pins=[]}
 function reset(){
  epoch++;clearTimeout(timer);clear();items=[];dialog?.remove();dialog=null;
  browse.hidden=fit.hidden=true;count.textContent='Photos';
 }
 async function image(host,f,small){
  try{
   const {url}=await Auth.media(f.own?'read':f.post?'read_post':'read',{id:f.id,post:f.post,thumbnail:small});
   if(!enabled()||!host.isConnected)return;
   const img=el('img');img.alt=f.label;img.referrerPolicy='no-referrer';img.src=url;host.append(img);
   if(f.sticker)decorate(host,img,f.sticker);
   if(!small)mountPanorama(host.parentNode,img,{sticker:f.sticker});
  }catch{host.textContent='Indisponible'}
 }
 function show(group){
  if(!enabled()||!group.length)return;
  dialog?.remove();
  const d=dialog=el('dialog','mp-dialog'),nav=el('div'),select=el('select');
  const prev=el('button','btn outline','←'),next=el('button','btn outline','→'),close=el('button','btn','Fermer');
  select.setAttribute('aria-label','Choisir une photo');
  group.forEach((f,i)=>select.append(el('option','',(i+1)+' / '+group.length+' · '+f.label)));
  const locate=el('button','btn outline','Situer sur la carte');
  const day=el('button','btn outline','Carnet du jour');
  nav.append(prev,select,next,locate,day,close);d.append(nav);toolbar.parentNode.append(d);
  function open(i){
   select.selectedIndex=(i+group.length)%group.length;
   const current=group[select.selectedIndex];
   locate.hidden=!current.point;
   day.hidden=!navigate||!current.date;
   day.onclick=()=>{d.close();navigate?.('journal',true,{date:current.date,place:current.place})};
   locate.onclick=()=>{if(enabled()&&current.point){d.close();map.jumpTo({center:current.point,zoom:current.precision==='city'?11:16})}};
   const stage=el('div','mp-stage'),imageBox=el('div');imageBox.append(stage);d.replaceChildren(nav,imageBox);
   if(privateMode&&current.own&&current.saved){const sharing=pinChoice();d.insertBefore(sharing.box,imageBox);sharing.select(current.id,{saved:true,lat:current.point[1],lon:current.point[0]});}
   image(stage,group[select.selectedIndex],false);
  }
  prev.onclick=()=>open(select.selectedIndex-1);next.onclick=()=>open(select.selectedIndex+1);
  select.onchange=()=>open(select.selectedIndex);close.onclick=()=>d.close();d.onclose=()=>d.remove();
  d.showModal();open(0);
 }
 function draw(){
  clear();if(!enabled())return;
  const cells=new Map(),box=map.getContainer();
  for(const f of shown()){
   if(!f.point)continue;
   const {x,y}=map.project(f.point);
   if(x<0||y<0||x>box.clientWidth||y>box.clientHeight)continue;
   const k=Math.floor(x/72)+'/'+Math.floor(y/72);
   if(!cells.has(k))cells.set(k,[]);
   cells.get(k).push(f);
  }
  for(const group of cells.values()){
   const f=group[0],b=el('button','mp-pin'),host=el('span');
   b.setAttribute('aria-label',f.label+' · '+group.length+' photo(s)');
   b.append(host,el('b','',String(group.length)));
   b.onclick=e=>{e.stopPropagation();show(group)};
   pins.push(new lib.Marker({element:b,anchor:'bottom',offset:[0,-18]}).setLngLat(f.point).addTo(map));
   queue.push([host,f]);pump();
  }
 }
 async function load(){
  reset();if(!enabled())return;
  const token=epoch;count.textContent='Photos…';
  try{
   const data=await Auth.rpc('loulous_map_gallery',{p_private:privateMode});
   if(token!==epoch||!enabled())return;
   items=rows(data,privateMode);
   const n=shown().filter(f=>f.point).length;
   count.textContent='Photos · '+n+' localisées sur '+shown().length;
   browse.hidden=!shown().length;fit.hidden=!n;
   let delay=300000;
   for(const p of data.shared)if(Date.parse(p.expires_at)>Date.now())delay=Math.min(delay,Date.parse(p.expires_at)-Date.now()+10);
   timer=setTimeout(load,delay);draw();
   if(context.post||context.place){
    const target=items.find(f=>f.post===context.post&&f.point)||items.find(f=>f.place===context.place&&f.point);
    if(target)map.jumpTo({center:target.point,zoom:target.precision==='city'?11:16});
    else count.textContent+=' · lieu non localisé';
    context={};
   }
  }catch{if(token===epoch){reset();count.textContent='Photos indisponibles · décocher puis recocher'}}
 }
 browse.onclick=()=>show(shown());
 fit.onclick=()=>{
  const bounds=new lib.LngLatBounds();
  shown().forEach(f=>{if(f.point)bounds.extend(f.point)});
  if(!bounds.isEmpty())map.fitBounds(bounds,{padding:65,maxZoom:15,duration:0});
 };
 toggle.onchange=()=>{try{localStorage.setItem(key,toggle.checked?'1':'0')}catch{}load()};
 return {setScope(cities){scope=cities;dialog?.remove();dialog=null;draw();if(enabled())count.textContent='Photos · '+shown().filter(f=>f.point).length+' localisées sur '+shown().length;browse.hidden=!shown().length;fit.hidden=!shown().some(f=>f.point)},attach(m,l){if(!m.project||!m.getContainer)return;map=m;lib=l;map.on('moveend',draw);load()},
 detach(){map?.off?.('moveend',draw);map=null;reset()}};
}
