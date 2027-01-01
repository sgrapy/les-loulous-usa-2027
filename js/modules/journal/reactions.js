import {create as el} from '../../utils/dom.js?v=0.8.32';
// Stable identifiers: the existing database stores Unicode reactions, not filenames.
// The artwork is a presentation layer and never changes the meaning or recorded counts.
export const REACTIONS=Object.freeze([
 {symbol:'❤️',id:'love',label:'Coup de cœur'},
 {symbol:'👍',id:'like',label:'J’aime'},
 {symbol:'😂',id:'laugh',label:'Trop drôle'},
 {symbol:'😍',id:'heart-eyes',label:'J’adore'},
 {symbol:'👏',id:'clap',label:'Bravo'},
 {symbol:'🇺🇸',id:'usa',label:'Vive les USA'},
 {symbol:'🥹',id:'moved',label:'Émouvant'},
 {symbol:'😮',id:'wow',label:'Incroyable'},
 {symbol:'🤩',id:'star',label:'Magnifique'},
 {symbol:'✈️',id:'flight',label:'Bon voyage'}
].map(Object.freeze));
const bySymbol=new Map(REACTIONS.map(x=>[x.symbol,x]));
export const symbols=Object.freeze(REACTIONS.map(x=>x.symbol));
export function reactionInfo(symbol){return bySymbol.get(symbol)||null}
export function artwork(symbol){
 const item=reactionInfo(symbol);
 return item?new URL('../../../assets/reactions/'+item.id+'.png?v=0.8.32',import.meta.url).href:null;
}
export function reactionMark(symbol){
 const mark=el('span','loulou-reaction'),url=artwork(symbol),info=reactionInfo(symbol);
 if(!url){mark.textContent=symbol;return mark}
 const img=el('img');img.alt=info.label;img.width=36;img.height=36;img.decoding='async';img.draggable=false;
 img.onerror=()=>mark.replaceChildren(document.createTextNode(symbol));
 mark.append(img);img.src=url;
 return mark;
}
export function reactionButton(button,symbol,selected,context=''){
 const label=reactionInfo(symbol)?.label||symbol;
 button.classList.add('loulou-reaction-button');
 button.setAttribute('aria-label',label+(context?' · '+context:''));
 button.setAttribute('aria-pressed',String(!!selected));button.title=label;
 button.replaceChildren(reactionMark(symbol));
 return button;
}
export function reactionCount(symbol,count,people){
 const chip=el('span','loulou-reaction-count');
 chip.title=(reactionInfo(symbol)?.label||symbol)+' : '+count;
 chip.append(reactionMark(symbol),el('span','loulou-reaction-number',String(count)));
 if(!Array.isArray(people))return chip;
 const details=el('details','reaction-detail'),summary=el('summary','reaction-summary'),names=el('div','reaction-people'),label=reactionInfo(symbol)?.label||symbol;
 summary.setAttribute('aria-label',label+' : '+count+' · personnes ayant réagi');
 chip.removeAttribute('title');
 const visible=people.filter(p=>p&&typeof p.name==='string');
 
 summary.append(chip);
 names.append(el('strong','',label));
 for(const p of visible)names.append(el('p','',p.name+(p.mine?' (toi)':'')));
 if(count>visible.length)names.append(el('p','hint',String(count-visible.length)+' compte(s) indisponible(s)'));
 details.append(summary,names);
 // Mouse hover opens without a click. Touch keeps the native disclosure.
 let hovering=false,lastPointer='';
 details.onpointerenter=e=>{if(e.pointerType==='mouse'){hovering=true;details.open=true}};
 details.onpointerleave=e=>{if(e.pointerType==='mouse'){hovering=false;details.open=false}};
 summary.onpointerdown=e=>{lastPointer=e.pointerType};
 summary.onclick=e=>{if(e.detail!==0&&(e.pointerType||lastPointer)==='mouse')e.preventDefault()};
 summary.onfocus=()=>{if(summary.matches?.(':focus-visible'))details.open=true};
 summary.onblur=()=>{if(!hovering)details.open=false};
 details.onkeydown=e=>{if(e.key==='Escape'){details.open=false;e.preventDefault();e.stopPropagation()}};
 details.ontoggle=()=>{
  details.classList.toggle('reaction-open',details.open);
  if(!details.open||!names.style||!names.getBoundingClientRect)return;
  names.style.left='0';names.style.top='100%';names.style.bottom='auto';
  const bounds=names.getBoundingClientRect(),width=document.documentElement?.clientWidth||globalThis.innerWidth;
  if(Number.isFinite(width)){
   const shift=Math.min(0,width-8-bounds.right);
   names.style.left=Math.max(8-bounds.left,shift)+'px';
  }
  const height=document.documentElement?.clientHeight||globalThis.innerHeight;
  if(Number.isFinite(height)&&bounds.bottom>height-8&&bounds.top-bounds.height>=8){names.style.top='auto';names.style.bottom='100%'}
 };
 return details;
}
