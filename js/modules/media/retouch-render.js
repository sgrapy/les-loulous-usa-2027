import {drawStickers} from './stickers-render.js?v=0.8.30';
import {normalize,geometry} from './retouch-model.js?v=0.8.30';
import {eligible,LIMITS} from './compression.js?v=0.8.30';
export async function decodeImage(file){
 if(!eligible(file))throw Error('FORMAT_IMAGE');
 let image,close;
 if(globalThis.createImageBitmap){try{image=await createImageBitmap(file,{imageOrientation:'from-image'});close=()=>image.close();}catch{}}
 if(!image){const u=URL.createObjectURL(file);image=new Image();try{image.src=u;await image.decode();}catch{URL.revokeObjectURL(u);throw Error('DECODE_IMAGE');}close=()=>URL.revokeObjectURL(u);}
 const width=image.naturalWidth||image.width,height=image.naturalHeight||image.height;
 if(width*height>LIMITS.maxPixels||width<1||height<1){close();throw Error('DIMENSIONS');}
 return {image,width,height,close};
}
export function adjustPixels(data,s,w,h){
 const contrast=1+s.contrast/100, exposure=2**(s.exposure/100), bright=s.brightness*1.1;
 const clamp=x=>Math.min(255,Math.max(0,x));
 let seed=127;
 for(let i=0;i<data.length;i+=4){
  const r=data[i],g=data[i+1],b=data[i+2],l=.2126*r+.7152*g+.0722*b,t=l/255;
  const chroma=(Math.max(r,g,b)-Math.min(r,g,b))/255, sat=1+s.saturation/100+s.vibrance/100*(1-chroma);
  const tone=s.highlights*1.05*t*t+s.shadows*.95*(1-t)**2+s.whites*.85*t**5+s.blacks*.85*(1-t)**5;
  const f=(v)=>((l+(v-l)*sat)*exposure-128)*contrast+128+bright+tone;
  const px=i/4,x=px%w,y=Math.floor(px/w),distance=Math.hypot((x-w/2)/(w/2),(y-h/2)/(h/2));
  const shade=1-s.vignette/100*.65*Math.max(0,Math.min(1,(distance-.35)/.8));
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=(seed/4294967296-.5)*s.grain*.65;
  data[i]=clamp((f(r)+s.temperature*.55+s.tint*.2)*shade+n);
  data[i+1]=clamp((f(g)-s.tint*.35)*shade+n);
  data[i+2]=clamp((f(b)-s.temperature*.55+s.tint*.2)*shade+n);
 }
 if(s.sharpness){const copy=new Uint8ClampedArray(data),a=s.sharpness/100*.55;for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=(y*w+x)*4;for(let c=0;c<3;c++){const j=i+c;data[j]=clamp(copy[j]+a*(4*copy[j]-copy[j-4]-copy[j+4]-copy[j-4*w]-copy[j+4*w]));}}}
 return data;
}
export function renderImage(canvas,source,settings,maxSide=1000,logo=null,stickerImages=new Map()){
 const s=normalize(settings),g=geometry(source.width,source.height,s,maxSide),{width:w,height:h}=g;
 canvas.width=w;canvas.height=h;const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true});if(!c)throw Error('CANVAS');
 c.fillStyle='#fff';c.fillRect(0,0,w,h);c.save();c.translate(w/2,h/2);
 c.rotate(s.rotation*Math.PI/180);c.scale(s.flipX?-1:1,s.flipY?-1:1);
 const rotated=s.rotation%180!==0,dw=rotated?h:w,dh=rotated?w:h,angle=s.straighten*Math.PI/180;
 // Zoom enough to avoid white corners when correcting the horizon.
 const scale=Math.max(Math.abs(Math.cos(angle))+Math.abs(Math.sin(angle))*dh/dw,Math.abs(Math.cos(angle))+Math.abs(Math.sin(angle))*dw/dh);
 c.rotate(angle);c.scale(scale,scale);c.drawImage(source.image,g.x,g.y,g.cw,g.ch,-dw/2,-dh/2,dw,dh);c.restore();
 const needs= ['brightness','exposure','contrast','saturation','vibrance','temperature','tint','highlights','shadows','whites','blacks','sharpness','grain','vignette'].some(k=>s[k]);
 if(needs){const pixels=c.getImageData(0,0,w,h);adjustPixels(pixels.data,s,w,h);c.putImageData(pixels,0,0);}
 if(s.blur){const temp=document.createElement('canvas');temp.width=w;temp.height=h;temp.getContext('2d').drawImage(canvas,0,0);if('filter'in c){c.filter='blur('+Math.max(1,s.blur/100*Math.max(w,h)*.006)+'px)';c.drawImage(temp,0,0);c.filter='none';}temp.width=temp.height=1;}
 if(s.border){const border=Math.min(w,h)*s.border/100;c.strokeStyle=s.borderColor;c.lineWidth=border*2;c.strokeRect(0,0,w,h);}
 if(s.text){const size=Math.max(9,Math.min(w,h)*s.textSize/100);c.font='bold '+size+'px '+s.font;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=Math.max(1,size*.08);c.strokeStyle='#000';c.fillStyle=s.color;const x=w*s.textX/100,y=h*s.textY/100; c.strokeText(s.text,x,y,w*.94);c.fillText(s.text,x,y,w*.94);}
 if(s.logo&&logo?.naturalWidth){const lw=Math.min(w*.2,h*.33),lh=lw*logo.naturalHeight/logo.naturalWidth;c.drawImage(logo,w-lw-w*.025,h-lh-h*.025,lw,lh);}
 drawStickers(c,s.stickers,w,h,stickerImages);
 return g;
}
export function encodeCanvas(canvas,type,quality){return new Promise((resolve,reject)=>canvas.toBlob(b=>b&&b.type===type?resolve(b):reject(Error('ENCODAGE_INDISPONIBLE')),type,quality));}
