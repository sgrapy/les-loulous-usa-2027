import { CONFIG as C } from '../config.js?v=0.9.11';
const KEY='loulous.session.v3';
const parse=(s)=>{try{return JSON.parse(s||'null')}catch{return null}};
const load=(store)=>{try{return parse(store.getItem(KEY))}catch{return null}};
const clear=(store)=>{try{store.removeItem(KEY)}catch{}};
const valid=(s)=>s&&typeof s.access_token==='string'&&typeof s.refresh_token==='string'&&Number.isFinite(s.expires_at);
const http=async(path,{token,body,method='GET'}={})=>{
  const r=await fetch(C.url+path,{method,headers:{apikey:C.publishableKey,...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(20000)});
  let data=null;try{data=await r.json()}catch{}
  if(!r.ok){const e=new Error('HTTP '+r.status);e.status=r.status;e.code=typeof data?.message==='string'&&/^[A-Z_]{3,60}$/.test(data.message)?data.message:'';if(Array.isArray(data?.points))e.points=data.points.filter(x=>Number.isInteger(x)&&x>=0&&x<15);throw e}
  return data;
};
const normalize=d=>{
  const s={access_token:d?.access_token,refresh_token:d?.refresh_token,expires_at:Number(d?.expires_at)||Math.floor(Date.now()/1000)+Number(d?.expires_in)};
  if(!valid(s))throw new Error('INVALID_SESSION');
  return s;
};
let current=null,remember=false,epoch=0,inflight=null;
function save(){
  if(!current)return;
  // No password is ever written. Persistence is opt-in (trusted devices only).
  const dest=remember?localStorage:sessionStorage;
  try{dest.setItem(KEY,JSON.stringify(current))}catch{}
}
function reset(){
  epoch++;current=null;inflight=null;clear(sessionStorage);clear(localStorage);
}
async function withLock(fn){
  if(remember&&navigator.locks?.request) return navigator.locks.request(KEY,fn);
  return fn();
}
async function getToken(){
  if(!current)throw new Error('NO_SESSION');
  if(remember){
    const shared=load(localStorage);
    if(!valid(shared)){reset();throw new Error('NO_SESSION')}
    if(shared.refresh_token!==current.refresh_token)current=shared;
  }
  if(Date.now()/1000<current.expires_at-60)return current.access_token;
  if(inflight)return inflight;
  const stamp=epoch;
  const task=withLock(async()=>{
    if(stamp!==epoch||!current)throw new Error('NO_SESSION');
    if(remember){
      const shared=load(localStorage);
      if(!valid(shared))throw new Error('NO_SESSION');
      current=shared;
      if(Date.now()/1000<current.expires_at-60)return current.access_token;
    }
    const before=current.refresh_token;
    const d=await http('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:before}});
    if(stamp!==epoch||!current||(remember&&load(localStorage)?.refresh_token!==before))throw new Error('NO_SESSION');
    current=normalize(d);save();return current.access_token;
  });
  inflight=task;
  try{return await task}finally{if(inflight===task)inflight=null}
}
export const Auth={
  async signIn(email,password,persist){
    reset();
    remember=!!persist&&!!navigator.locks?.request;
    const stamp=epoch;
    const data=await http('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
    const fresh=normalize(data);
    const user=await http('/auth/v1/user',{token:fresh.access_token});
    if(stamp!==epoch||typeof user?.id!=='string')throw new Error('INVALID_SESSION');
    current=fresh;save();return user;
  },
  async restore(){
    const tab=load(sessionStorage),device=load(localStorage);
    current=valid(tab)?tab:valid(device)?device:null;
    remember=!valid(tab)&&valid(device);
    if(!current)return null;
    return this.user();
  },
  async user(){return http('/auth/v1/user',{token:await getToken()})},
  async select(table,query=''){return http('/rest/v1/'+table+query,{token:await getToken()})},
  async rpc(fn,body={}){return http('/rest/v1/rpc/'+fn,{method:'POST',token:await getToken(),body})},
  async publicJournal(){return http('/rest/v1/rpc/loulous_journal_public',{method:'POST',body:{}})},
  async publicPublications(){return http('/rest/v1/rpc/loulous_publications_public',{method:'POST',body:{}})},
  async publicGeo(){return http('/rest/v1/rpc/loulous_geo_public',{method:'POST',body:{}})},
  async publicSettings(){return http('/rest/v1/rpc/loulous_public_settings',{method:'POST',body:{}})},
  async routeCalculate(body){return http('/functions/v1/route-calculate',{method:'POST',token:await getToken(),body})},
  async media(action,body={},onProgress){
    const token=await getToken(),url=C.url+'/functions/v1/media-photos?action='+encodeURIComponent(action);
    if(action==='upload'||action==='upload_av'){
      return new Promise((resolve,reject)=>{
        const x=new XMLHttpRequest();x.open('POST',url);x.timeout=180000;let timer;const clean=()=>clearTimeout(timer);
        x.setRequestHeader('apikey',C.publishableKey);x.setRequestHeader('Authorization','Bearer '+token);x.setRequestHeader('Content-Type','application/octet-stream');
        x.upload.onprogress=e=>{if(e.lengthComputable)onProgress?.(Math.round(100*e.loaded/e.total))};
        x.upload.onload=()=>{onProgress?.(100);timer=setTimeout(()=>x.abort(),110000)};
        x.onload=()=>{clean();let data;try{data=JSON.parse(x.responseText)}catch{}if(x.status>=200&&x.status<300&&data)resolve(data);else reject(Object.assign(Error(data?.message||'MEDIA_NETWORK'),{code:data?.message||'MEDIA_NETWORK',status:x.status,stage:data?.stage}));};
        x.onerror=x.ontimeout=x.onabort=()=>{clean();reject(Object.assign(Error('MEDIA_NETWORK'),{code:'MEDIA_NETWORK'}))};x.send(body);
      });
    }
    const r=await fetch(url,{method:'POST',headers:{apikey:C.publishableKey,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(['init','inventory'].includes(action)?120000:30000)});
    let data;try{data=await r.json()}catch{}if(!r.ok||!data)throw Error(data?.message||'MEDIA_NETWORK');return data;
  },
  async backblazeStatus(){return http('/functions/v1/b2-test',{method:'POST',token:await getToken(),body:{action:'list'}})},
  async anonymousProbe(){return http('/rest/v1/loulous_access_probe?select=scope')},
  async signOut(scope='local'){
    const token=current?.access_token;
    reset();
    if(token)await http('/auth/v1/logout?scope='+scope,{method:'POST',token});
  },
  clear:reset,
  get remembered(){return remember},
  get active(){return !!current},
  get supportsRemember(){return !!navigator.locks?.request}
};
