export const LIMITS=Object.freeze({maxSide:2560,quality:.85,maxBytes:1500000,thumbSide:320,thumbBytes:80000,maxInput:35*1024*1024,maxPixels:50000000});
export function fitted(w,h,side){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1||side<1)throw Error('MEDIA_DIMENSIONS');
 const ratio=Math.min(1,side/Math.max(w,h));return {width:Math.max(1,Math.round(w*ratio)),height:Math.max(1,Math.round(h*ratio))};
}
export function eligible(file){return file.size>0&&file.size<=LIMITS.maxInput&&(/^(image\/(jpeg|png|webp|heic|heif))$/i.test(file.type)||(!file.type&&/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)));}
function encode(source,dimensions,quality){
 const c=document.createElement('canvas');c.width=dimensions.width;c.height=dimensions.height;
 const ctx=c.getContext('2d',{alpha:false});if(!ctx)throw Error('MEDIA_CANVAS');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(source,0,0,c.width,c.height);
 return new Promise((resolve,reject)=>c.toBlob(blob=>{c.width=c.height=1;if(blob?.type==='image/jpeg')resolve(blob);else reject(Error('MEDIA_ENCODE'));},'image/jpeg',quality));
}
async function adapt(source,w,h,side,max,quality){
 for(let iteration=0;iteration<12;iteration++){
  const dimensions=fitted(w,h,side),blob=await encode(source,dimensions,quality);
  if(blob.size<=max)return {...dimensions,blob};
  if(quality>.55)quality=Math.max(.55,quality-.1);else{side=Math.floor(Math.min(side,Math.max(dimensions.width,dimensions.height))*.8);quality=.75;}
 }
 throw Error('MEDIA_COMPRESS');
}
async function decode(file){
 if(globalThis.createImageBitmap){try{const bmp=await createImageBitmap(file,{imageOrientation:'from-image'});return {image:bmp,width:bmp.width,height:bmp.height,close:()=>bmp.close()};}catch{}}
 const url=URL.createObjectURL(file),img=new Image();try{img.src=url;await img.decode();return {image:img,width:img.naturalWidth,height:img.naturalHeight,close:()=>URL.revokeObjectURL(url)};}catch{URL.revokeObjectURL(url);throw Error('MEDIA_DECODE');}
}
export async function compressPhoto(file,progress=()=>{}){
 if(!eligible(file))throw Error('MEDIA_FORMAT');
 progress("Décodage de l’image",0);
 const source=await decode(file);
 try{
  if(source.width*source.height>LIMITS.maxPixels)throw Error('MEDIA_DIMENSIONS');
  progress("Compression de la photo",25);
  const main=await adapt(source.image,source.width,source.height,LIMITS.maxSide,LIMITS.maxBytes,LIMITS.quality);
  progress("Création de la miniature",50);
  const thumb=await adapt(source.image,source.width,source.height,LIMITS.thumbSide,LIMITS.thumbBytes,.75);
  progress("Vérification de l’empreinte",75);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await main.blob.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
  progress("Photo préparée",100);
  return {main:main.blob,thumb:thumb.blob,width:main.width,height:main.height,digest};
 }finally{source.close();}
}
export async function packet(main,thumb){
 if(main.size<1||main.size>LIMITS.maxBytes||thumb.size<1||thumb.size>LIMITS.thumbBytes)throw Error('MEDIA_TOO_LARGE');
 const out=new Uint8Array(4+main.size+thumb.size);new DataView(out.buffer).setUint32(0,main.size);
 out.set(new Uint8Array(await main.arrayBuffer()),4);out.set(new Uint8Array(await thumb.arrayBuffer()),4+main.size);return out;
}
export function formatBytes(n){return n>=1e9?(n/1e9).toFixed(2)+' Go':n>=1e6?(n/1e6).toFixed(2)+' Mo':Math.ceil(n/1000)+' Ko';}
