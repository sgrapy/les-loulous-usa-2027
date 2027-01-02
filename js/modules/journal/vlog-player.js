import {Auth} from '../../services/auth.js?v=0.9.12';
import {create as el} from '../../utils/dom.js?v=0.9.12';
const formatDuration=ms=>{const s=Math.max(0,Math.ceil(Number(ms||0)/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const button=(text,label,fn)=>{const b=el('button','btn outline',text);b.type='button';b.setAttribute('aria-label',label);b.onclick=fn;return b};
// Inline player: chosen cover is the poster; otherwise the first decoded video frame.
// Lazy loading prevents fetching the first clip of every episode on the page.
export function vlogPlayer(host,episode,live,{action="read_vlog",compact=false}={}){
 const panel=el('div','vlog-player'),stage=el('div','vlog-stage'),player=el('video','vlog-video'),info=el('div','vlog-player-info'),indicator=el('span','vlog-indicator'),length=el('span','vlog-duration',formatDuration(episode.duration_ms)),retry=button('Réessayer','Réessayer le chargement',()=>void load(pos,false));
 let pos=0,stamp=0,started=false,observer,urlTime=0,refreshing=false,customPoster=false;
 const clips=Array.isArray(episode.clips)?episode.clips:[];
 const valid=()=>live()&&panel.isConnected;
 player.poster=new URL('../../../assets/images/backgrounds/route-ouest.webp?v=0.9.12',import.meta.url).href;
 player.controls=true;player.playsInline=true;player.preload='none';player.referrerPolicy='no-referrer';
 player.setAttribute('aria-label','Vidéo : '+episode.title);
 retry.hidden=true;indicator.setAttribute('role','status');indicator.textContent='Chargement de la vidéo…';
 if(episode.duration_ms>0)stage.append(player,length);else stage.append(player);panel.append(stage,info);host.append(panel);
 const prev=button('←','Clip précédent',()=>void load(pos-1,true)),next=button('→','Clip suivant',()=>void load(pos+1,true));
 info.append(prev,indicator,next,retry);
 prev.hidden=next.hidden=clips.length<2;prev.disabled=true;next.disabled=true;
 const status=()=>{indicator.textContent=clips.length>1?'Clip '+(pos+1)+' / '+clips.length:'';prev.disabled=pos<=0;next.disabled=pos>=clips.length-1;};
 const fail=()=>{if(!valid())return;indicator.textContent='Vidéo indisponible. Réessaie.';retry.hidden=false;statusControls()};
 function statusControls(){prev.disabled=pos<=0;next.disabled=pos>=clips.length-1;}
 async function load(index,auto=false,resume=0){
  if(!valid()||index<0||index>=clips.length)return;
  const token=++stamp;started=true;pos=index;retry.hidden=true;player.pause();indicator.textContent='Chargement'+(clips.length>1?' du clip '+(index+1)+' / '+clips.length:' de la vidéo')+'…';statusControls();
  // Only the first clip uses the custom cover; a subsequent clip gets its own frame.
  if(index!==0){customPoster=false;player.removeAttribute('poster');}
  try{
   const {url}=await Auth.media(action,{id:clips[index],post:episode.id});
   if(!valid()||token!==stamp)return;
   urlTime=Date.now();player.preload='auto';player.src=url;
   if(resume>0)player.addEventListener('loadedmetadata',()=>{if(valid()&&token===stamp&&Number.isFinite(player.duration))player.currentTime=Math.min(resume,Math.max(0,player.duration-.1))},{once:true});
   if(auto)await player.play().catch(()=>{});
  }catch{if(token===stamp)fail()}
 }
 player.onloadeddata=()=>{if(!valid())return;refreshing=false;if(!customPoster)player.removeAttribute('poster');status();retry.hidden=true;};
 player.onerror=()=>{if(valid())fail();};
 player.onplay=()=>{
  // Expired links are refreshed before continuing an old paused stream.
  if(!refreshing&&urlTime&&Date.now()-urlTime>13*60000){refreshing=true;const time=player.currentTime;void load(pos,true,time).finally(()=>{refreshing=false});}
 };
 player.onended=()=>{if(pos+1<clips.length)void load(pos+1,true);else status();};
 async function begin(){
  if(!valid()||started)return;
  if(!clips.length){indicator.textContent='Aucun clip disponible.';return;}
  if(episode.cover){
   const initial=stamp;
   Auth.media('read_vlog_cover',{id:episode.cover,post:episode.id}).then(({url})=>{
    if(valid()&&pos===0&&stamp<=initial+1&&!player.currentTime&&player.paused){customPoster=true;player.poster=url;}
   }).catch(()=>{});
  }
  await load(0);
 }
 // Establish a useful fallback even before a slow connection has provided the frame.
 if(typeof IntersectionObserver==='undefined')queueMicrotask(begin);
 else{observer=new IntersectionObserver(entries=>{if(!valid()){observer.disconnect();return}if(entries.some(e=>e.isIntersecting)){observer.disconnect();void begin()}},{rootMargin:'100px'});observer.observe(panel);}
 return {panel,playing:()=>!player.paused&&!player.ended,dispose(){observer?.disconnect();stamp++;player.pause();player.removeAttribute('src');player.removeAttribute('poster');player.load();}};
}
