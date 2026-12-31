import {Auth} from '../../services/auth.js?v=0.8.26';
import {create as el} from '../../utils/dom.js?v=0.8.26';
// Vlog covers deliberately request only the stored thumbnail; never the full photo.
export function vlogCover(host,episode,live){
 if(!episode.cover)return;
 const wrap=el('div','vlog-cover'),fallback=el('p','hint','Couverture indisponible');fallback.hidden=true;wrap.append(fallback);host.append(wrap);
 const load=async()=>{try{const result=await Auth.media('read_vlog_cover',{id:episode.cover,post:episode.id});if(!live()||!wrap.isConnected)return;const img=el('img');img.alt='Couverture du vlog '+episode.title;img.referrerPolicy='no-referrer';img.loading='lazy';img.onerror=()=>{img.remove();fallback.hidden=false};img.src=result.url;wrap.append(img)}catch{if(live()&&wrap.isConnected)fallback.hidden=false}};
 void load();
}
export const vlogsForDay=(episodes,date)=>(episodes||[]).filter(e=>e.audience!=='private'&&e.filmed_on===date);
