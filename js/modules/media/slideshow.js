import {mountPanorama} from './panorama.js?v=0.8.32';
import {create as el} from '../../utils/dom.js?v=0.8.32';
import {Auth} from '../../services/auth.js?v=0.8.32';
export function choose(selection,items){
 for(const item of items)if(selection.size<24)selection.set(item.id,item);
 return items.every(item=>selection.has(item.id));
}
export function slides(items){return items.filter(item=>item.kind==='photo')}
export function slideshow(host,items,alive,start=0,auto=true){
 const d=el('dialog','usa-show'),stage=el('div','usa-frame'),desc=el('p'),controls=el('div','usa-controls');
 const button=(label,fn)=>{const b=el('button','btn outline',label);b.onclick=fn;controls.append(b);return b};
 let index=start,timer,seq=0,playing=auto&&items.length>1,loaded=false;
 const delay=el('select');delay.setAttribute('aria-label','Durée par photo');
 for(const t of [3,5,8,12])delay.add(new Option(t+' s',t,false,t===5));
 function schedule(){
  clearTimeout(timer);
  pause.textContent=playing?'Pause':'Lecture';
  if(loaded&&playing&&items.length>1)timer=setTimeout(()=>move(1),Number(delay.value)*1000);
 }
 function move(step){
  if(!alive()||!d.open)return;
  loaded=false;clearTimeout(timer);controls.querySelector(".pano-launch")?.remove();
  index=(index+step+items.length)%items.length;
  const item=items[index],id=++seq;
  desc.textContent=[(index+1)+' / '+items.length,item.caption,item.city,item.shot_day].filter(Boolean).join(' · ');
  stage.textContent='Chargement…';
  const valid=()=>id===seq&&alive()&&d.open;
  const fail=()=>{if(valid()){stage.textContent='Photo indisponible. Passe à la suivante ou réessaie.';playing=false;schedule()}};
  Auth.media('read',{id:item.id}).then(({url})=>{
   if(!valid())return;
   const img=el('img');img.alt=item.caption||'Photo privée';img.referrerPolicy='no-referrer';
   img.onload=()=>{if(valid()){stage.replaceChildren(img);controls.querySelector(".pano-launch")?.remove();mountPanorama(controls,img,{onOpen:()=>{playing=false;schedule()}});loaded=true;schedule()}};
   img.onerror=fail;img.src=url;
  }).catch(fail);
 }
 button('← Précédente',()=>move(-1));
 const pause=button('Lecture',()=>{playing=!playing;schedule();if(!loaded)move(0)});
 pause.disabled=items.length===1;
 button('Suivante →',()=>move(1));controls.append(delay);delay.onchange=schedule;
 button('Fermer',()=>d.close());
 d.onkeydown=e=>{
  if(e.target===delay)return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
 };
 let x;
 stage.ontouchstart=e=>{x=e.touches[0].clientX};
 stage.ontouchend=e=>{const delta=e.changedTouches[0].clientX-x;if(Math.abs(delta)>55)move(delta<0?1:-1)};
 function clean(){clearTimeout(timer);seq++;d.remove()}
 d.onclose=clean;d.setAttribute('aria-label','Diaporama privé');d.append(stage,desc,controls);host.append(d);d.showModal();schedule();move(0);
 return clean;
}
