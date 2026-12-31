import {create as el} from '../../utils/dom.js?v=0.8.26';
import {Auth} from '../../services/auth.js?v=0.8.26';
import {source} from './context-values.js?v=0.8.26';
import {decode} from './layers.js?v=0.8.26';
import {paint,styles} from './postcard-render.js?v=0.8.26';
import {compressPhoto} from '../media/compression.js?v=0.8.26';

async function image(src){
 const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.src=src;await img.decode();return img;
}
export async function postcard(host,rows,city,live,apply){
 const modal=el('dialog','postcard'),view=el('canvas'),status=el('p','','Préparation…'),tools=el('div','pc-fields'),actions=el('div','pc-fields'),items=[];
 function button(name,fn){const b=el('button','btn outline',name);b.type='button';b.onclick=fn;return b}
 function field(name,values,initial){
  const label=el('label','',name),input=el(values?'select':'input');
  if(values)for(const v of values){const o=el('option','',v);o.value=v;input.append(o)}
  if(initial!==undefined)input.value=initial;
  input.oninput=draw;label.append(input);tools.append(label);return input;
 }
 const theme=field('Cadre',[...Object.keys(styles),'Sans cadre']),format=field('Format',['Paysage','Carré','Portrait']);
 const title=field('Titre',null,city||'Sur la route'),caption=field('Message',null,'');title.maxLength=45;caption.maxLength=90;
 const selected=field('Photo à recadrer',rows.map((_,i)=>String(i+1)));
 const sliders=['Horizontal','Vertical'].map((name,i)=>{
  const input=field(name,null,50);input.type='range';input.oninput=()=>{items[+selected.value-1][i?'fy':'fx']=+input.value/100;draw()};return input;
 });
 function focus(){const item=items[+selected.value-1];sliders[0].value=item.fx*100;sliders[1].value=item.fy*100}
 selected.oninput=focus;
 const mime=field('Export',['JPEG','PNG','WebP']);
 function draw(){
  const plain=theme.value==='Sans cadre';
  title.disabled=caption.disabled=plain;
  [view.width,view.height]=({Paysage:[1800,1200],Carré:[1500,1500],Portrait:[1200,1800]})[format.value];
  paint(view,items,{plain,theme:plain?'Route 66':theme.value,title:title.value,caption:caption.value});
 }
 const close=button('Fermer',()=>modal.close());
 modal.append(close,el('h3','','Ma carte postale'),status,view);host.append(modal);modal.showModal();
 modal.onclose=()=>{modal.remove();view.width=view.height=1};
 const active=()=>live()&&modal.open;
 async function output(download){
  if(!active()||!confirm(download?'Exporter cette image avec le texte et les stickers visibles ?':'Remplacer la sélection par le montage seul ? Les fichiers sources restent intacts. Les stickers seront intégrés à l’image.'))return;
  const type=download?'image/'+mime.value.toLowerCase():'image/jpeg';
  actions.inert=tools.inert=true;
  try{
   const blob=await new Promise(resolve=>view.toBlob(resolve,type,.93));
   if(!active())return;
   if(!blob||blob.type!==type)throw Error();
   if(download){
    const a=el('a');a.href=URL.createObjectURL(blob);a.download='loulous-2027.'+type.split('/')[1];modal.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    status.textContent='Téléchargement demandé.';
   }else{
    const c=await compressPhoto(blob);if(active()){apply(c);modal.close()}
   }
  }catch{status.textContent='Export impossible. Essaie le JPEG ou vérifie les accès aux photos.'}
  finally{actions.inert=tools.inert=false}
 }
 try{
  for(const row of rows){
   if(!active())return;
   const photo=await image(row.id?(await Auth.media('read',{id:row.id})).url:row.url);
   const arts=[];for(const l of decode(row.sticker))arts.push({...l,img:await image(source(l.id))});
   items.push({image:photo,arts,fx:.5,fy:.5});
  }
  if(!active())return;
  actions.append(button('Permuter avec la première',()=>{const i=+selected.value-1;[items[0],items[i]]=[items[i],items[0]];selected.value='1';focus();draw()}),button('Télécharger',()=>output(true)),button('Utiliser le montage seul',()=>output(false)));
  modal.append(tools,actions);draw();status.textContent='Vérifie le cadrage et les informations visibles avant de partager.';
 }catch{status.textContent='Photo ou sticker inaccessible. Actualise la photothèque ou vérifie la connexion.'}
}
