import { CONFIG as C } from '../config.js?v=0.9.12';
import { $ } from '../utils/dom.js?v=0.9.12';
export function tripClock(now,departure=C.departure,returnDate=C.returnDate){
 const target=Date.parse(departure),end=Date.parse(returnDate);
 if(!Number.isFinite(target)||!Number.isFinite(end)||end<=target)return {label:'Road trip',value:'Dates à confirmer',phase:'unknown',digits:[0,0,0,0]};
 const day=86400000;
 const remaining=Math.max(0,Math.ceil((target-now)/1000));
 const digits=[Math.floor(remaining/86400),Math.floor(remaining%86400/3600),Math.floor(remaining%3600/60),remaining%60];
 const [d,h,m,s]=digits.map(x=>String(x).padStart(2,'0'));
 if(now<target)return {label:'Départ dans',value:d+' j '+h+' h '+m+' m '+s+' s',phase:'before',digits};
 if(now<end)return {label:'Road trip en cours',value:'Jour '+(Math.floor((now-target)/day)+1)+' · '+Math.ceil((end-now)/day)+' j restants',phase:'during',digits};
 return {label:'Depuis le retour',value:Math.floor((now-end)/day)+' j · Nos souvenirs',phase:'after',digits};
}
function countdown(){
 const state=tripClock(Date.now());
 ['days','hours','minutes','seconds'].forEach((id,i)=>{$(id).textContent=String(state.digits[i]).padStart(2,'0');});
 $('clock').hidden=state.phase!=='before';
 $('count-title').textContent=state.phase==='before'?'La route nous attend.':state.phase==='during'?'Le voyage a commencé !':state.phase==='after'?'Les souvenirs restent.':'Notre voyage';
 $('count-detail').textContent=state.phase==='before'?'Départ le '+new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Europe/Paris'}).format(new Date(C.departure)):'Road trip USA · juillet 2027';
 $('header-count-label').textContent=state.label;$('header-count-value').textContent=state.value;
}
export function initCountdown(){countdown();setInterval(countdown,1000)}
