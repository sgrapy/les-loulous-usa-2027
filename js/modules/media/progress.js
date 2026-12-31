import {create as el} from '../../utils/dom.js?v=0.8.26';
export const boundedPercent=n=>Math.max(0,Math.min(100,Number.isFinite(n)?n:0));
export function progressValue(done,total,current=0){
 return total>0?boundedPercent(100*(done+boundedPercent(current)/100)/total):0;
}
export function batchProgress(){
 const box=el('section','transfer-progress'),title=el('strong'),label=el('p'),bar=el('progress'),file=el('progress');
 box.hidden=true;bar.max=file.max=100;bar.setAttribute('aria-label','Progression du lot');file.setAttribute('aria-label','Progression du fichier en cours');
 label.setAttribute('role','status');box.append(title,bar,label,file);
 function update(phase,done,total,current,text,indeterminate=false){
  box.hidden=false;title.textContent=phase+' · '+done+' / '+total+' traité(s) · '+Math.floor(progressValue(done,total,current))+' %';
  bar.value=progressValue(done,total,current);
  label.textContent=text;
  if(indeterminate)file.removeAttribute('value');else file.value=boundedPercent(current);
  file.hidden=done>=total;
 }
 return {box,update,clear(){box.hidden=true}};
}
