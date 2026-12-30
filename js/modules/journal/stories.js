import {Auth} from '../../services/auth.js?v=0.8.15';
import {create as el} from '../../utils/dom.js?v=0.8.15';
import {artworkURL} from '../media/sticker-catalog.js?v=0.8.15';
function button(label,fn){
 const b=el('button','btn outline',label);b.type='button';b.onclick=fn;return b;
}
export function storyCard(card,p){
 let dialog,expiry,observer; 
 const expired=()=>Date.now()>=p.until;
 function cleanup(){observer?.disconnect();dialog?.close();card.remove();clearTimeout(expiry)}
 if(expired()){cleanup();return}
 expiry=setTimeout(cleanup,Math.min(86400000,p.until-Date.now()));
 queueMicrotask(()=>{if(!card.isConnected)return cleanup();observer=new MutationObserver(()=>{if(!card.isConnected)cleanup()});observer.observe(document.body,{childList:true,subtree:true})});
 const open=button('Voir la story · '+p.photos.length+' photo(s)',()=>{
  if(expired())return cleanup();
  dialog=el('dialog','story-player');
  const stage=el('div','story-stage'),caption=el('p','',[p.city,p.summary,p.body].filter(Boolean).join(' · '));
  let index=0,stamp=0,timer,paused=false,ready=false,start;
  const prev=button('←',()=>show(index-1)),next=button('→',()=>show(index+1)),count=el('span'),close=button('Fermer',()=>dialog.close());
  prev.setAttribute('aria-label','Photo précédente');next.setAttribute('aria-label','Photo suivante');
  function schedule(){clearTimeout(timer);if(!paused&&ready)timer=setTimeout(()=>show(index+1),5000)}
  const pause=button('Pause',()=>{paused=!paused;pause.textContent=paused?'Reprendre':'Pause';schedule()});
  async function show(i){
   if(expired())return cleanup();
   if(i>=p.photos.length)return dialog.close();
   if(i<0)return;
   index=i;const token=++stamp,photo=p.photos[i];ready=false;clearTimeout(timer);
   prev.disabled=i===0;count.textContent=(i+1)+' / '+p.photos.length;
   stage.textContent='Chargement…';
   const fail=()=>{if(token===stamp&&dialog.open)stage.replaceChildren(button('Réessayer',()=>show(i)))};
   try{
    const {url}=await Auth.media('read_post',{post:p.id,id:photo.id});
    if(!dialog.open||token!==stamp||!card.isConnected)return;
    if(expired())return cleanup();
    const img=el('img');img.alt='Photo '+(i+1);img.referrerPolicy='no-referrer';
    img.onload=()=>{if(token===stamp&&dialog.open){ready=true;schedule()}};
    img.onerror=fail;stage.replaceChildren(img);img.src=url;
    if(photo.sticker&&artworkURL(photo.sticker)){const art=el('img','story-art');art.alt='';art.src=artworkURL(photo.sticker);stage.append(art)}
   }catch{fail()}
  }
  dialog.onkeydown=e=>{if(e.key==='ArrowRight')show(index+1);if(e.key==='ArrowLeft')show(index-1)};
  stage.ontouchstart=e=>start=e.touches[0].clientX;
  stage.ontouchend=e=>{const delta=e.changedTouches[0].clientX-start;if(Math.abs(delta)>55)show(index-Math.sign(delta))};
  const bar=el('div','story-bar');bar.append(prev,count,pause,next,close);
  const local=dialog;
  dialog.onclose=()=>{stamp++;clearTimeout(timer);local.remove()};
  dialog.append(el('strong','',p.author),stage,caption,bar);card.append(dialog);dialog.showModal();show(0);
 });
 card.append(el('p','journal-meta',p.author+' · Story jusqu’au '+new Date(p.until).toLocaleString('fr-FR')),open);
 const loadCover=()=>Auth.media('read_post',{post:p.id,id:p.photos[0].id,thumbnail:true}).then(({url})=>{
  if(card.isConnected&&!expired()){const img=el('img','story-cover');img.alt='';img.src=url;open.prepend(img)}
 }).catch(()=>{});
 if(typeof IntersectionObserver==='undefined')loadCover();else{const io=new IntersectionObserver(([e])=>{if(e.isIntersecting){io.disconnect();loadCover()}});io.observe(open)}
}
