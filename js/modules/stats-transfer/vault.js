import {validateDraft} from './model.js?v=0.8.24';
export const STATS_KEY='loulous.stats.offline.v1';
const enc=new TextEncoder(),dec=new TextDecoder(),aad=enc.encode(STATS_KEY);
const b64=bytes=>btoa(Array.from(bytes,x=>String.fromCharCode(x)).join(''));
const un64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const derive=async(phrase,salt)=>crypto.subtle.deriveKey({name:'PBKDF2',salt,hash:'SHA-256',iterations:600000},await crypto.subtle.importKey('raw',enc.encode(phrase),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
function check(phrase){if(typeof phrase!=='string'||phrase.length<12||phrase.length>256)throw Error('Phrase secrète : 12 à 256 caractères.')}
export function readStatsVault(){try{return localStorage.getItem(STATS_KEY)}catch{return null}}
export function clearStatsVault(){try{localStorage.removeItem(STATS_KEY)}catch{}}
export async function encryptStats(draft,phrase){check(phrase);validateDraft(draft);const bytes=enc.encode(JSON.stringify(draft));if(bytes.length>450000)throw Error('Copie trop volumineuse. Réduis la période ou les catégories.');const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(phrase,salt),data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,bytes);return JSON.stringify({v:1,salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(data))})}
export async function decryptStats(raw,phrase,{now=Date.now(),allowExpired=false}={}){
 check(phrase);if(typeof raw!=='string'||raw.length>700000)throw Error('Copie invalide.');let d;
 try{const o=JSON.parse(raw),salt=un64(o.salt),iv=un64(o.iv);if(o.v!==1||salt.length!==16||iv.length!==12)throw Error();const key=await derive(phrase,salt);d=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},key,un64(o.data))))}catch{throw Error('Phrase incorrecte ou copie endommagée.')}
 validateDraft(d);if(now<d.created)throw Error('Horloge incorrecte.');if(!allowExpired&&now>=d.expires)throw Error('Copie expirée. Reconnecte-toi pour la synchroniser.');return d;
}
export async function saveStats(expected,draft,phrase,alive=()=>true){
 const raw=await encryptStats(draft,phrase);
 const write=()=>{if(!alive())throw Error('Coffre verrouillé.');if(readStatsVault()!==expected)throw Error('Copie modifiée dans un autre onglet.');localStorage.setItem(STATS_KEY,raw);return raw};
 return globalThis.navigator?.locks?.request?navigator.locks.request(STATS_KEY,write):write();
}
