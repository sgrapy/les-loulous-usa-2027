import {create as el} from '../../utils/dom.js?v=0.8.29';
import {decorate} from '../journal/layers.js?v=0.8.29';

export function isPanorama(w,h){return w>0&&h>0&&(w/h>=2||h/w>=2)}
export function geometry(w,h,vw,vh,zoom=1){
 if(![w,h,vw,vh].every(n=>Number.isFinite(n)&&n>0))return null;
 const fit=Math.min(vw/w,vh/h),cover=Math.max(vw/w,vh/h);
 const scale=Math.max(fit,Math.min(cover*4,cover*zoom));
 return {w:w*scale,h:h*scale,fit,cover,scale,min:fit/cover};
}
export function mountPanorama(host,image,{onOpen,sticker}={}){
 const b=el('button','btn outline pano-launch','Explorer / zoomer');b.type='button';
 b.disabled=!image.naturalWidth;
 const update=()=>{b.disabled=!image.naturalWidth;b.textContent=isPanorama(image.naturalWidth,image.naturalHeight)?'Explorer le panorama':'Explorer / zoomer'};
 image.addEventListener('load',update);image.addEventListener('error',()=>b.disabled=true);update();
 b.onclick=e=>{
  e.stopPropagation();if(!image.naturalWidth)return;onOpen?.();openPanorama(host,image,sticker);
 };
 host.prepend(b);return b;
}
function openPanorama(host,source,sticker){
 const d=el('dialog','pano-dialog'),bar=el('div','pano-controls'),viewport=el('div','pano-viewport'),canvas=el('div','pano-canvas'),plane=el('div','pano-plane'),img=el('img'),status=el('p','pano-status');
 d.setAttribute('aria-label','Exploration de la photo');viewport.tabIndex=0;
 viewport.setAttribute('aria-label','Photo déplaçable. Utilise les flèches pour te déplacer et + ou − pour zoomer.');
 img.alt=source.alt;img.referrerPolicy='no-referrer';img.draggable=false;
 plane.append(img);canvas.append(plane);viewport.append(canvas);d.append(bar,viewport,status);host.append(d);
 let zoom=1,layout=null,ready=false,observer,pointers=new Map();
 function button(label,fn){const b=el('button','btn outline',label);b.type='button';b.onclick=fn;bar.append(b);return b}
 const w=source.naturalWidth,h=source.naturalHeight;
 const minus=button('−',()=>change(zoom/1.3)),plus=button('+',()=>change(zoom*1.3));
 minus.setAttribute('aria-label','Dézoomer');plus.setAttribute('aria-label','Zoomer');
 button('Vue entière',()=>change(0));button('Explorer',()=>change(1));button('Fermer',()=>d.close());
 function render(target=zoom,anchor){
  const vw=viewport.clientWidth,vh=viewport.clientHeight;
  const g=geometry(w,h,vw,vh,target);if(!g)return;
  const ax=anchor?.x??vw/2,ay=anchor?.y??vh/2;
  const oldX=layout?(viewport.scrollLeft+ax-Math.max(0,(vw-layout.w)/2))/layout.w:.5;
  const oldY=layout?(viewport.scrollTop+ay-Math.max(0,(vh-layout.h)/2))/layout.h:.5;
  zoom=g.scale/g.cover;layout=g;
  plane.style.width=g.w+'px';plane.style.height=g.h+'px';
  canvas.style.width=Math.max(vw,g.w)+'px';canvas.style.height=Math.max(vh,g.h)+'px';
  viewport.scrollLeft=oldX*g.w+Math.max(0,(vw-g.w)/2)-ax;
  viewport.scrollTop=oldY*g.h+Math.max(0,(vh-g.h)/2)-ay;
  minus.disabled=zoom<=g.min+0.001;plus.disabled=zoom>=3.999;
  status.textContent=(isPanorama(w,h)?'Panorama '+(w>h?'horizontal':'vertical'):'Photo')+' · '+Math.round(g.scale/g.fit*100)+' % · Glisse pour te déplacer, pince ou utilise + / − pour zoomer.';
 }
 function change(z,a){if(ready)render(z,a)}
 function center(){const rect=viewport.getBoundingClientRect();return rect}
 const touchDist=()=>{const [a,b]=[...pointers.values()];return b?Math.hypot(a.x-b.x,a.y-b.y):0};
 viewport.onpointerdown=e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();viewport.focus({preventScroll:true});pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});viewport.setPointerCapture(e.pointerId)};
 viewport.onpointermove=e=>{
  const last=pointers.get(e.pointerId);if(!last)return;
  const before=touchDist();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2&&before>0){const after=touchDist(),r=center(),[a,b]=[...pointers.values()];change(zoom*after/before,{x:(a.x+b.x)/2-r.left,y:(a.y+b.y)/2-r.top})}
  else if(pointers.size===1){viewport.scrollLeft-=e.clientX-last.x;viewport.scrollTop-=e.clientY-last.y}
 };
 viewport.onpointerup=viewport.onpointercancel=viewport.onlostpointercapture=e=>pointers.delete(e.pointerId);
 viewport.onwheel=e=>{e.preventDefault();const r=center();change(zoom*Math.exp(-e.deltaY*.002),{x:e.clientX-r.left,y:e.clientY-r.top})};
 d.onkeydown=e=>{
  e.stopPropagation();
  const step=80;
  if(e.key==='ArrowLeft')viewport.scrollLeft-=step;
  else if(e.key==='ArrowRight')viewport.scrollLeft+=step;
  else if(e.key==='ArrowUp')viewport.scrollTop-=step;
  else if(e.key==='ArrowDown')viewport.scrollTop+=step;
  else if(e.key==='+'||e.key==='=')change(zoom*1.3);
  else if(e.key==='-')change(zoom/1.3);
  else return;
  e.preventDefault();
 };
 for(const event of ['touchstart','touchend','touchmove'])d.addEventListener(event,e=>e.stopPropagation());
 d.onclose=()=>{observer?.disconnect();d.remove()};
 d.showModal();
 img.onerror=()=>{status.textContent='Photo indisponible. Ferme puis rouvre la photo.'};
 img.onload=()=>{if(!d.open)return;ready=true;render();if(sticker)decorate(plane,img,sticker);if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(()=>{if(!d.isConnected){observer.disconnect();return}if(d.open)render()});observer.observe(viewport)}};
 img.src=source.currentSrc||source.src;
 viewport.focus({preventScroll:true});
}
