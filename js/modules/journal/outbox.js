import {saveAuto} from '../media/photo-geo.js?v=0.8.19';
import {derive,MAX_AGE} from '../../services/offline.js?v=0.8.19';
import {packet} from '../media/compression.js?v=0.8.19';
const bytes=s=>new TextEncoder().encode(s);
const params=r=>({name:'AES-GCM',iv:r.iv,additionalData:bytes(JSON.stringify([r.owner,r.id,r.created]))});
export async function seal(owner,phrase,fields,rows){
 if(!owner||phrase.length<12||phrase.length>256||!rows.length||rows.length>20)throw Error('FORMAT');
 const r={owner,id:crypto.randomUUID(),created:Date.now(),salt:crypto.getRandomValues(new Uint8Array(16)),iv:crypto.getRandomValues(new Uint8Array(12))};
 const parts=[],photos=[];
 for(const p of rows){
  const data=p.id?null:await packet(p.main,p.thumb);
  if(data)parts.push(data);
  photos.push({location:p.main?p.context?.location||null:null,id:p.id||null,sticker:p.sticker||'',size:data?.length||0});
 }
 const meta=bytes(JSON.stringify({...fields,photos})),head=new DataView(new ArrayBuffer(4));
 head.setUint32(0,meta.length);
 r.data=await crypto.subtle.encrypt(params(r),await derive(phrase,r.salt),await new Blob([head,meta,...parts]).arrayBuffer());
 return r;
}
export async function openPost(r,phrase,owner){
 if(r.owner!==owner)throw Error('OWNER');
 const buf=await crypto.subtle.decrypt(params(r),await derive(phrase,r.salt),r.data);
 const end=4+new DataView(buf).getUint32(0);
 const content=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,end-4)));
 let offset=end;
 for(const p of content.photos){if(p.size)p.binary=new Uint8Array(buf,offset,p.size);offset+=p.size}
 return content;
}
function db(mode,action){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('loulous-photo-queue',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('posts',{keyPath:'id'}).createIndex('owner','owner');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const base=req.result,tx=base.transaction('posts',mode);
   base.close();
   tx.onabort=()=>reject(tx.error);
   const request=action(tx.objectStore('posts'));
   tx.oncomplete=()=>resolve(request.result);
  };
 });
}
export const pending=owner=>db('readonly',s=>s.index('owner').getAllKeys(owner));
export const read=id=>db('readonly',s=>s.get(id));
export const add=r=>db('readwrite',s=>s.add(r));
export const remove=id=>db('readwrite',s=>s.delete(id));
export async function deliver(r,phrase,owner,api,live,checkpoint=async()=>{}){
 const check=()=>{if(!live())throw Error('STOP')};
 check();
 const content=await openPost(r,phrase,owner);
 if(Date.now()-r.created>=MAX_AGE||Date.now()<r.created)throw Error('EXPIRED');
 check();
 if((await api.user()).id!==owner)throw Error('OWNER');
 async function lookup(){
  check();
  const state=await api.rpc('loulous_journal_editor');
  check();
  if(!state.enabled||!state.allowed)throw Error('DENIED');
  return state.posts.find(p=>p.id===r.id);
 }
 let post=await lookup();
 const photos=[];
 for(const [i,p] of content.photos.entries()){
  check();
  let id=p.id;
  if(!id){
   if(post)throw Error('CONFLICT');
   const result=await api.media('upload',p.binary);
   if(result.state!=='ready'||!result.id)throw Error('UPLOAD');
   id=result.id;
   // Checkpoints are sealed separately to keep the media identifiers private.
   p.id=id;
   check();await checkpoint(content);
  }
  if(p.location){check();await saveAuto(id,p.location,api)}
  photos.push({id,sticker:p.sticker});
 }
 if(new Set(photos.map(p=>p.id)).size!==photos.length)throw Error('DUPLICATE');
 content.photos=photos;
 if(!post){
  check();
  await api.rpc('loulous_journal_write',{p_id:r.id,p_action:'save',p_revision:0,p_content:content,p_audience:null,p_recipients:[]});
  post=await lookup();
 }
 if(!post||post.deleted||['title','body','city','summary','type'].some(k=>(post.content[k]??'')!==content[k])||
 post.content.photos?.length!==photos.length||photos.some((p,i)=>p.id!==post.content.photos[i].id||p.sticker!==(post.content.photos[i].sticker||'')))throw Error('CONFLICT');
 check();
}
export async function progress(r,phrase,content){
 const next={...r,iv:crypto.getRandomValues(new Uint8Array(12))};
 const photos=content.photos.map(({id,size,sticker,location})=>({id,size,sticker,location}));
 const meta=bytes(JSON.stringify({...content,photos})),head=new DataView(new ArrayBuffer(4));
 head.setUint32(0,meta.length);
 const binary=content.photos.map(p=>p.binary).filter(Boolean);
 next.data=await crypto.subtle.encrypt(params(next),await derive(phrase,r.salt),await new Blob([head,meta,...binary]).arrayBuffer());
 await db('readwrite',s=>{
  const req=s.getKey(r.id);
  req.onsuccess=()=>{if(req.result)s.put(next);else s.transaction.abort()};
  return req;
 });
}
