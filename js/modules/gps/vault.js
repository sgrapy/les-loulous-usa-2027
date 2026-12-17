// Un brouillon privé par appareil et compte. Aucun jeton ni GPS en clair sur disque.
import {validateTrack} from './model.js?v=0.6.12';
const PREFIX='loulous.gps.v1:',enc=new TextEncoder(),dec=new TextDecoder();
const b64=b=>btoa(Array.from(b,x=>String.fromCharCode(x)).join(''));
const un64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const keyName=uid=>PREFIX+uid;
const derive=async(phrase,salt)=>crypto.subtle.deriveKey({name:'PBKDF2',salt,hash:'SHA-256',iterations:600000},await crypto.subtle.importKey('raw',enc.encode(phrase),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
export function hasVault(uid){try{return !!localStorage.getItem(keyName(uid))}catch{return false}}
export function clearVaults(){try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k?.startsWith(PREFIX))localStorage.removeItem(k)}}catch{}}
export function removeVault(uid){localStorage.removeItem(keyName(uid))}
export async function openVault(uid,phrase){
 if(typeof phrase!=='string'||phrase.length<12||phrase.length>256)throw Error('Phrase secrète : 12 à 256 caractères.');
 let raw=localStorage.getItem(keyName(uid));
 if(raw?.length>2000000)throw Error('Brouillon trop volumineux.');
 const obj=raw?JSON.parse(raw):null;
 if(obj&&obj.v!==1)throw Error('Brouillon incompatible.');
 const salt=obj?un64(obj.salt):crypto.getRandomValues(new Uint8Array(16));
 if(salt.length!==16)throw Error('Brouillon invalide.');
 const key=await derive(phrase,salt),aad=enc.encode(keyName(uid));
 let track=null;
 if(obj)try{const iv=un64(obj.iv);if(iv.length!==12)throw Error();track=validateTrack(JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},key,un64(obj.data)))))}catch{throw Error('Phrase incorrecte ou brouillon endommagé.')}
 return {track,async save(track,alive=()=>true){
  validateTrack(track);const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,enc.encode(JSON.stringify(track)));
  if(alive()){if(localStorage.getItem(keyName(uid))!==raw)throw Error('Brouillon modifié dans un autre onglet.');const next=JSON.stringify({v:1,salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(data))});localStorage.setItem(keyName(uid),next);raw=next;}
 }};
}
