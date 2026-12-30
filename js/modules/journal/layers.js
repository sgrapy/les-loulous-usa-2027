import {ids} from './layer-ids.js?v=0.8.16';
import {artworkURL} from '../media/sticker-catalog.js?v=0.8.16';
export const clamp=(n,min,max)=>Math.round(Math.min(max,Math.max(min,n)));
export function encode(layers){
 if(!layers.length)return '';
 if(layers.length>6)throw Error('LIMIT');
 return 'zz1-'+layers.map(({id,x,y,size,angle})=>{
  const i=ids.indexOf(id);
  if(i<0||![x,y,size,angle].every(Number.isFinite))throw Error('INVALID');
  return [i,clamp(x,0,1000),clamp(y,0,1000),clamp(size,80,900),clamp(angle,-180,180)+180].map(v=>v.toString(36).padStart(2,'0')).join('');
 }).join('');
}
export function decode(s){
 if(!s)return [];
 if(artworkURL(s))return [{id:s,x:830,y:810,size:300,angle:0}];
 if(!/^zz1-(?:[a-z0-9]{10}){1,6}$/.test(s))return [];
 const result=[];
 for(const chunk of s.slice(4).match(/.{10}/g)){
  const [i,x,y,size,a]=chunk.match(/../g).map(v=>parseInt(v,36));
  if(!ids[i]||x>1000||y>1000||size<80||size>900||a>360)return [];
  result.push({id:ids[i],x,y,size,angle:a-180});
 }
 return result;
}
export function place(node,l){
 node.style.left=l.x/10+'%';node.style.top=l.y/10+'%';
 node.style.width=l.size/10+'%';node.style.transform='translate(-50%,-50%) rotate('+l.angle+'deg)';
}
export function decorate(host,img,s){
 const layers=decode(s);if(!layers.length)return;
 const clip=document.createElement('span'),plane=document.createElement('span');
 clip.className='layer-clip';plane.className='layer-plane';clip.append(plane);host.append(clip);
 for(const l of layers){
  const art=document.createElement('img');art.src=artworkURL(l.id);art.alt='';place(art,l);plane.append(art);
 }
 function fit(){
  if(!img.naturalWidth||!img.clientWidth)return;
  const scale=(getComputedStyle(img).objectFit==='cover'?Math.max:Math.min)(img.clientWidth/img.naturalWidth,img.clientHeight/img.naturalHeight);
  plane.style.width=img.naturalWidth*scale+'px';plane.style.height=img.naturalHeight*scale+'px';
  clip.style.width=img.clientWidth+'px';clip.style.height=img.clientHeight+'px';
 }
 img.addEventListener('load',fit);if(typeof ResizeObserver!=='undefined')new ResizeObserver(fit).observe(img);
 fit();
}
