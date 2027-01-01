import {create as el} from '../../utils/dom.js?v=0.8.32';
export const boundedPercent=n=>Math.max(0,Math.min(100,Number.isFinite(n)?n:0));
export function progressValue(done,total,current=0){
 return total>0?boundedPercent(100*(done+boundedPercent(current)/100)/total):0;
}
export function batchProgress(){
 const box=el('section','transfer-progress'),title=el('strong'),label=el('p'),bar=el('progress'),file=el('progress');
 box.hidden=true;bar.max=file.max=100;bar.setAttribute('aria-label','Progression du lot');file.setAttribute('aria-label','Progression du fichier en cours');
 label.setAttribute('role','status');box.append(title,bar,label,file);
 let timer;const stop=()=>clearInterval(timer);
 function update(phase,done,total,current,text,indeterminate=false){
  stop();box.hidden=false;title.textContent=phase+' · '+done+' / '+total+' traité(s) · '+Math.floor(progressValue(done,total,current))+' %';
  bar.value=progressValue(done,total,current);
  label.textContent=text;
  if(indeterminate){file.removeAttribute('value');const started=Date.now();timer=setInterval(()=>{if(!box.isConnected){stop();return}label.textContent=text+' · '+Math.floor((Date.now()-started)/1000)+' s';},1000);}else file.value=boundedPercent(current);
  file.hidden=done>=total;
 }
 return {box,update,fail(text){stop();box.hidden=false;title.textContent="Opération non confirmée";label.textContent=text;file.hidden=true;},clear(){stop();box.hidden=true}};
}
