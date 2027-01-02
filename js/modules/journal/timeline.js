import {publicationLabel} from './model.js?v=0.9.10';
import {mountPanorama} from '../media/panorama.js?v=0.9.10';
import {decorate} from './layers.js?v=0.9.10';
import {Auth} from '../../services/auth.js?v=0.9.10';
import {create as el} from '../../utils/dom.js?v=0.9.10';
const icons={sun:'☀',mountain:'▲',road:'↔',cactus:'🌵',star:'★'};
export function avatar(p){
 return Object.hasOwn(icons,p.avatar)?icons[p.avatar]:Array.from(p.author.trim())[0]?.toLocaleUpperCase('fr')||'?';
}
export function split(posts,compact){
 const stories=[],regular=[];
 for(const p of posts)if(p.until){if(p.until>Date.now())stories.push(p)}else regular.push(p);
 return {stories,regular:regular.slice(0,compact?3:100)};
}
export function byline(p,type){
 const head=el('header','feed-head'),info=el('div'),icon=el('span','feed-avatar',avatar(p));
 icon.setAttribute('aria-hidden','true');
 info.append(el('strong','',p.author||'Voyageur'),el('div','journal-meta',[publicationLabel(p.published_at,p.date),type,p.city].filter(Boolean).join(' · ')));
 head.append(icon,info);return head;
}
function button(label,fn){
 const b=el('button','btn outline',label);b.type='button';b.onclick=fn;return b;
}
function frame(url,p,i){
 const box=el('span','feed-frame'),img=el('img');
 img.referrerPolicy='no-referrer';img.alt='Photo '+(i+1);img.src=url;box.append(img);
 decorate(box,img,p.sticker);
 return box;
}
export function mosaic(card,p){
 const n=p.photos.length,grid=el('div','feed-grid tiles-'+Math.min(n,5));
 card.append(grid);
 async function get(i,thumbnail){
  return (await Auth.media('read_post',{post:p.id,id:p.photos[i].id,thumbnail})).url;
 }
 function view(index){
  const dialog=el('dialog','story-player'),stage=el('div','story-stage'),bar=el('div','story-bar'),count=el('span');
  let seq=0;
  const prev=button('←',()=>show(index-1)),next=button('→',()=>show(index+1));
  prev.setAttribute('aria-label','Photo précédente');next.setAttribute('aria-label','Photo suivante');
  async function show(i){
   if(i<0||i>=n)return;
   index=i;const stamp=++seq;stage.textContent='Chargement…';bar.querySelector('.pano-launch')?.remove();
   count.textContent=(i+1)+' / '+n;prev.disabled=!i;next.disabled=i===n-1;
   const fail=()=>{if(dialog.open&&stamp===seq)stage.replaceChildren(button('Réessayer',()=>show(i)))};
   try{
    const url=await get(i,false);
    if(dialog.open&&stamp===seq&&card.isConnected){
     const f=frame(url,p.photos[i],i);f.firstChild.onerror=fail;stage.replaceChildren(f);mountPanorama(bar,f.firstChild,{sticker:p.photos[i].sticker});
    }
   }catch{fail()}
  }
  bar.append(prev,count,next,button('Fermer',()=>dialog.close()));
  dialog.append(el('strong','',p.author),stage,el('div','',p.city),bar);card.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.onkeydown=e=>{if(e.key==='ArrowRight')show(index+1);if(e.key==='ArrowLeft')show(index-1)};
  let x;stage.ontouchstart=e=>x=e.touches[0].clientX;
  stage.ontouchend=e=>{const d=e.changedTouches[0].clientX-x;if(Math.abs(d)>55)show(index-Math.sign(d))};
  dialog.showModal();show(index);
 }
 p.photos.slice(0,5).forEach((photo,i)=>{
  const tile=button('…',()=>view(i));tile.className='feed-tile';grid.append(tile);
  tile.setAttribute('aria-label','Ouvrir la photo '+(i+1)+' sur '+n);
  async function load(){
   try{
    const url=await get(i,n>1);if(!tile.isConnected)return;
    const f=frame(url,photo,i);f.firstChild.onerror=()=>tile.textContent='Ouvrir la photo';
    tile.replaceChildren(f);if(i===4&&n>5)tile.append(el('span','feed-more','+'+(n-5)));
   }catch{tile.textContent='Ouvrir la photo'}
  }
  if(typeof IntersectionObserver==='undefined')void load();
  else{const obs=new IntersectionObserver(([e])=>{if(e.isIntersecting){obs.disconnect();void load()}});obs.observe(tile)}
 });
}
