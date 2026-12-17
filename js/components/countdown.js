import { CONFIG as C } from '../config.js?v=0.6.12';
import { $ } from '../utils/dom.js?v=0.6.12';

function countdown(){
  const now=Date.now(), target=Date.parse(C.departure), end=Date.parse(C.returnDate);
  const remaining=Math.max(0, Math.floor((target-now)/1000));
  const digits=[Math.floor(remaining/86400),Math.floor(remaining%86400/3600),Math.floor(remaining%3600/60),remaining%60];
  ['days','hours','minutes','seconds'].forEach((id,i)=>{$(id).textContent=String(digits[i]).padStart(2,'0');});
  if(now>=target){
    $('clock').hidden=true;
    $('count-title').textContent=now<end?'Le voyage a commencé !':'Les souvenirs restent.';
    $('count-detail').textContent=now<end?'Road trip USA · juillet 2027':'Road trip USA · juillet 2027';
  } else {
    $('clock').hidden=false;
    $('count-title').textContent='La route nous attend.';
    $('count-detail').textContent='Départ le 6 juillet 2027';
  }
}
export function initCountdown() {
  countdown();
  setInterval(countdown,1000);
}
