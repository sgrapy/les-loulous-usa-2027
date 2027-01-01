import {label as layerLabel,source} from './context-values.js?v=0.8.30';
import {contextPanel} from './context-panel.js?v=0.8.30';
import {create as el} from '../../utils/dom.js?v=0.8.30';
import {ARTWORK,ART_BY_ID,artworkURL,COLLECTIONS} from '../media/sticker-catalog.js?v=0.8.30';
import {decode,encode,place,clamp} from './layers.js?v=0.8.30';
export function editLayers(host,row,done,city=""){
 const modal=el('dialog','layer-dialog'),board=el('div','layer-board'),photo=el('img'),tools=el('div','layer-tools'),palette=el('div','layer-palette'),packs=el('select'),info=el('p'),controls=el('div','layer-tools');
 let layers=decode(row.sticker),index=layers.length-1,undo=[],redo=[],points=new Map(),base;
 const button=(name,action)=>{const b=el('button','btn outline',name);b.type='button';b.onclick=action;return b};
 const checkpoint=()=>{undo.push(encode(layers));if(undo.length>60)undo.shift();redo=[]};
 function history(from,to){
  if(!from.length)return;
  to.push(encode(layers));layers=decode(from.pop());index=layers.length-1;render();
 }
 function add(id){
  if(layers.length>=6){info.textContent='Six stickers maximum. Retire un calque pour en ajouter un autre.';return}
  checkpoint();index=layers.length;layers.push({id,x:400+index*40,y:400+index*40,size:300,angle:0});render();
 }
 function modify(fn){if(index<0)return;checkpoint();fn();render()}
 function render(){
  board.replaceChildren(photo);points.clear();
  layers.forEach((l,i)=>{
   const b=button('',()=>{}),art=el('img');art.src=source(l.id);art.alt=layerLabel(l.id);art.draggable=false;
   b.className='layer-handle';b.append(art);place(b,l);board.append(b);
   b.onpointerdown=e=>{
    if(points.size&&index!==i)return;
    if(!points.size)checkpoint();
    index=i;sync();b.setPointerCapture(e.pointerId);points.set(e.pointerId,e);start();
   };
   b.onpointermove=e=>{
    if(index!==i||!points.has(e.pointerId))return;
    points.set(e.pointerId,e);
    const g=gesture(),r=board.getBoundingClientRect();
    l.x=clamp(base.l.x+1000*(g.x-base.x)/r.width,0,1000);
    l.y=clamp(base.l.y+1000*(g.y-base.y)/r.height,0,1000);
    l.size=clamp(base.l.size*g.d/base.d,80,900);
    l.angle=Math.round((base.l.angle+g.a-base.a+900)%360-180);
    place(b,l);sync();
   };
   b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>{if(points.delete(e.pointerId)&&points.size)start()};
   b.onfocus=()=>{index=i;sync()};
   b.onkeydown=e=>{
    const d={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowDown:[0,10],ArrowUp:[0,-10]}[e.key];
    if(!d)return;e.preventDefault();checkpoint();l.x=clamp(l.x+d[0],0,1000);l.y=clamp(l.y+d[1],0,1000);place(b,l);
   };
  });sync();
 }
 function gesture(){
  const [a,b=a]=points.values(),dx=b.clientX-a.clientX,dy=b.clientY-a.clientY;
  return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,d:Math.max(1,Math.hypot(dx,dy)),a:Math.atan2(dy,dx)*180/Math.PI};
 }
 function start(){base={...gesture(),l:{...layers[index]}}}
 const ranges=[];
 for(const [name,key,min,max] of [['Taille','size',80,900],['Rotation','angle',-180,180]]){
  const label=el('label','',name),input=el('input');input.type='range';input.min=min;input.max=max;
  input.onpointerdown=checkpoint;input.onkeydown=checkpoint;
  input.oninput=()=>{if(index>=0){layers[index][key]=Number(input.value);place(board.children[index+1],layers[index]);sync()}};
  label.append(input);controls.append(label);ranges.push([input,key]);
 }
 function sync(){
  const l=layers[index];
  info.textContent=l?(index+1)+' / '+layers.length+' · '+layerLabel(l.id)+' · '+l.size/10+' % · '+l.angle+'°':'Choisis un sticker pour commencer.';
  for(const [input,key] of ranges){input.disabled=!l;if(l)input.value=l[key]}
  layers.forEach((_,i)=>board.children[i+1].setAttribute('aria-pressed',String(i===index)));
 }
 controls.append(button('Calque suivant',()=>{if(layers.length){index=(index+1)%layers.length;sync()}}),button('Au premier plan',()=>modify(()=>{layers.push(...layers.splice(index,1));index=layers.length-1})),button('Dupliquer',()=>{if(index>=0&&layers.length<6)modify(()=>{layers.push({...layers[index],x:(layers[index].x+60)%1001});index=layers.length-1})}),button('Retirer',()=>modify(()=>{layers.splice(index,1);index=layers.length-1})));
 tools.append(button('Annuler le geste',()=>history(undo,redo)),button('Rétablir',()=>history(redo,undo)),button('Fermer sans appliquer',()=>modal.close()),button('Appliquer',()=>{if(layers.some(l=>l.id.startsWith('@'))&&!confirm('Ces informations seront visibles par les destinataires de la photo. Appliquer ?'))return;row.sticker=encode(layers);modal.close();done()}));
 for(const c of COLLECTIONS){const o=el('option','',c.label);o.value=c.id;packs.append(o)}
 packs.setAttribute('aria-label','Collection de stickers');
 packs.onchange=()=>{palette.replaceChildren();for(const t of ARTWORK.filter(t=>t.collection===packs.value)){
  const b=button('',()=>add(t.id)),img=el('img');img.src=artworkURL(t.id);img.alt=t.label;img.loading='lazy';b.append(img);palette.append(b)
 }};
 photo.alt='Photo à décorer';photo.src=row.url;photo.referrerPolicy='no-referrer';
 photo.onerror=()=>info.textContent='Photo indisponible. Ferme et actualise la photothèque.';
 modal.append(el('h3','','Décorer ma photo'),tools,board,info,controls,contextPanel(row.context||{},city,add,packs),packs,palette);
 host.append(modal);modal.onclose=()=>modal.remove();modal.showModal();render();packs.onchange();
}
