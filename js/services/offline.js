export const OFFLINE_KEY='loulous.usa.plan.offline.v1';
export const MAX_AGE=7*24*60*60*1000;
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=bytes=>btoa(Array.from(bytes,x=>String.fromCharCode(x)).join(''));
const un64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
async function derive(phrase,salt){
 const base=await crypto.subtle.importKey('raw',enc.encode(phrase),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function encryptSnapshot(snapshot,phrase,now=Date.now()){
 if(typeof phrase!=='string'||phrase.length<12||phrase.length>256)throw Error('Phrase secrète : 12 à 256 caractères.');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const key=await derive(phrase,salt);
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify({snapshot,created:now,expires:now+MAX_AGE})));
 return JSON.stringify({v:1,salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(data))});
}
export async function decryptSnapshot(raw,phrase,now=Date.now()){
 if(typeof raw!=='string'||raw.length>500000||typeof phrase!=='string'||phrase.length>256)throw Error('Copie locale invalide.');
 const obj=JSON.parse(raw);
 if(obj.v!==1||typeof obj.data!=='string')throw Error('Copie locale incompatible.');
 const salt=un64(obj.salt),iv=un64(obj.iv);if(salt.length!==16||iv.length!==12)throw Error('Copie locale invalide.');
 let plain;
 try{const key=await derive(phrase,salt);plain=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},key,un64(obj.data))));}
 catch{throw Error('Phrase secrète incorrecte ou copie endommagée.');}
 if(!Number.isFinite(plain.created)||plain.expires!==plain.created+MAX_AGE||now>=plain.expires||now<plain.created)throw Error('Copie expirée : recrée-la en ligne.');
 return plain;
}
export function readOfflineSnapshot(){try{return localStorage.getItem(OFFLINE_KEY)}catch{return null}}
export function clearOfflineSnapshot(){try{localStorage.removeItem(OFFLINE_KEY)}catch{}}
export function storeOfflineSnapshot(raw){localStorage.setItem(OFFLINE_KEY,raw)}
