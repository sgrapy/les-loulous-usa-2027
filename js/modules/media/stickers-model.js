import {ART_BY_ID} from './sticker-catalog.js?v=0.8.27';
export const MAX_STICKERS=20,MAX_IMAGE_CHARS=160000,MAX_PROJECT_CHARS=3500000;
export const DESTINATIONS=[
 ['Seattle','Washington',47.6062,-122.3321],['Baker City','Oregon',44.7749,-117.8344],['Elko','Nevada',40.8324,-115.7631],['Las Vegas','Nevada',36.1699,-115.1398],['Palm Springs','Californie',33.8303,-116.5453],['San Diego','Californie',32.7157,-117.1611],['Los Angeles','Californie',34.0522,-118.2437],['Hollywood','Californie',34.0928,-118.3287],['Malibu','Californie',34.0259,-118.7798],['Santa Monica','Californie',34.0195,-118.4912],['Beverly Hills','Californie',34.0736,-118.4004],['San Francisco','Californie',37.7749,-122.4194],['Sacramento','Californie',38.5816,-121.4944],['Eureka','Californie',40.8021,-124.1637],['Eugene','Oregon',44.0521,-123.0868],['Salem','Oregon',44.9429,-123.0351],['Portland','Oregon',45.5152,-122.6784],['Forks','Washington',47.9504,-124.3855]];
export const STYLES={road:'Panneau routier',stamp:'Tampon de passeport',retro:'Carte postale rétro',neon:'Néon',ribbon:'Bandeau',badge:'Écusson',text:'Texte libre',image:'Image personnelle',artwork:'Autocollant illustré'};
const templates=[
 ['city','Ville','road','Ville', '#286348'],['state','État','stamp','État', '#91342c'],['date','Date de prise de vue','ribbon','Date','#263a50'],['time','Heure locale','ribbon','Heure','#263a50'],['day','Jour du voyage','badge','JOUR','#274b70'],['temperature','Température','badge','TEMPÉRATURE','#b35b30'],['weather','Météo','retro','MÉTÉO','#315c71'],['distance','Distance parcourue','road','DISTANCE','#286348'],['altitude','Altitude','badge','ALTITUDE','#405c46'],['steps','Nombre de pas','ribbon','PAS','#30547c'],['sunset','Golden hour','retro','GOLDEN HOUR','#a64f29'],['place','Lieu touristique','stamp','SOUVENIR','#994c44'],['custom','Texte libre','text','Mon road trip','#ffffff']];
export const TEMPLATES=Object.fromEntries(templates.map(([id,label,style,text,color])=>[id,{id,label,style,text,color}]));
export const THEMED=[
 ['usa','USA 2027','badge','USA 2027','#284d73',''],['route66','Route 66','badge','ROUTE 66','#364554',''],['diner','American Diner','retro','AMERICAN DINER','#a13235',''],['pacific','Pacific Coast','retro','PACIFIC COAST','#316b78',''],['forest','Forêts & montagnes','stamp','PACIFIC NORTHWEST','#46664d','Washington,Oregon'],['desert','Désert du Nevada','retro','DESERT ROAD','#a75d33','Nevada'],['vegas','Las Vegas','neon','LAS VEGAS','#f06a9e','Las Vegas'],['seattle','Seattle','road','SEATTLE','#286348','Seattle'],['hollywood','Hollywood','retro','HOLLYWOOD','#936249','Los Angeles,Hollywood,Beverly Hills'],['goldengate','Golden Gate','badge','GOLDEN GATE','#b44832','San Francisco'],['forks','Forks','stamp','FORKS • WA','#416354','Forks'],['california','California','retro','CALIFORNIA','#b06c3d','Californie'],['roadtrip','Road trip','road','ROAD TRIP','#286348',''],['sunset','Golden hour','retro','GOLDEN HOUR','#b05c32','']];
export const THEMES=THEMED.map(([id,label,style,text,color,forPlace])=>({id:'theme-'+id,label,style,text,color,forPlace}));
const cap=(v,l,h,d)=>typeof v==='number'&&Number.isFinite(v)?Math.max(l,Math.min(h,v)):d;
const clean=(v,n)=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,' ').slice(0,n):'';
export function validImage(s){
 if(typeof s!=='string'||s.length>MAX_IMAGE_CHARS||!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(s))return false;
 try{const b=atob(s.slice(22,54));if(b.length!==24||b.slice(12,16)!=='IHDR')return false;
 const n=p=>b.charCodeAt(p)*16777216+b.charCodeAt(p+1)*65536+b.charCodeAt(p+2)*256+b.charCodeAt(p+3);
 return n(8)===13&&n(16)>0&&n(16)<=512&&n(20)>0&&n(20)<=512;}catch{return false;}
}
export function normalizeLayer(o){
 if(!o||typeof o!=='object'||Array.isArray(o))return null;
 const style=Object.hasOwn(STYLES,o.style)?o.style:'text';
 if(style==='image'&&!validImage(o.image))return null;
 if(style==='artwork'&&(typeof o.asset!=='string'||!Object.hasOwn(ART_BY_ID,o.asset)))return null;
 return {style,text:style==='artwork'?ART_BY_ID[o.asset].label:clean(o.text,80),subtitle:clean(o.subtitle,60),x:cap(o.x,0,100,50),y:cap(o.y,0,100,76),size:cap(o.size,5,120,45),rotation:cap(o.rotation,-180,180,0),opacity:cap(o.opacity,0.1,1,1),color:/^#[0-9a-f]{6}$/i.test(o.color)?o.color:'#286348',font:['sans-serif','serif','monospace'].includes(o.font)?o.font:'sans-serif',mirror:o.mirror===true,locked:o.locked===true,...(style==='image'?{image:o.image,aspect:cap(o.aspect,.1,10,1)}:{}),...(style==='artwork'?{asset:o.asset}:{})};
}
export function normalizeLayers(a){return Array.isArray(a)?a.slice(0,MAX_STICKERS).map(normalizeLayer).filter(Boolean):[];}
export function layerFromTemplate(t,value='',subtitle=''){
 return normalizeLayer({style:t.style,text:value||t.text,subtitle,color:t.color,asset:t.style==='artwork'?t.id:undefined});
}
export function nearestDestination(lat,lon,maxKm=50){
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
 const rad=Math.PI/180;let best=null;
 for(const [city,state,la,lo] of DESTINATIONS){const a=Math.sin((la-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(la*rad)*Math.sin((lo-lon)*rad/2)**2;const km=6371*2*Math.asin(Math.min(1,Math.sqrt(a)));if(!best||km<best.km)best={city,state,km};}
 return best&&best.km<=maxKm?best:null;
}
export function recommended(city,state){return [...THEMES].sort((a,b)=>Number(b.forPlace.split(',').includes(city)||b.forPlace.split(',').includes(state))-Number(a.forPlace.split(',').includes(city)||a.forPlace.split(',').includes(state)));}
export function dimensions(layer,w,h){
 const sw=Math.min(w,h)*layer.size/100;
 return {w:sw,h:layer.style==='artwork'?sw*ART_BY_ID[layer.asset].height/ART_BY_ID[layer.asset].width:layer.style==='image'?sw/layer.aspect:layer.style==='badge'?sw*.78:layer.style==='stamp'?sw*.58:sw*.43};
}
export function hitLayer(layers,x,y,w,h){
 for(let i=layers.length-1;i>=0;i--){const l=layers[i],a=-l.rotation*Math.PI/180,dx=x-l.x*w/100,dy=y-l.y*h/100;const qx=dx*Math.cos(a)-dy*Math.sin(a),qy=dx*Math.sin(a)+dy*Math.cos(a),r=dimensions(l,w,h);
 if(Math.abs(qx)<=r.w/2&&Math.abs(qy)<=r.h/2)return i;}return -1;
}
export function positionLayer(l,dx,dy,w,h){return normalizeLayer({...l,x:l.x+dx/w*100,y:l.y+dy/h*100});}
export function rotateAngle(degrees){return ((degrees+180)%360+360)%360-180;}
export function moveOrder(layers,i,delta){const a=[...layers],j=i+delta;if(i<0||i>=a.length||j<0||j>=a.length)return {layers:a,index:i};[a[i],a[j]]=[a[j],a[i]];return {layers:a,index:j};}
