export const OFFLINE_KEY='loulous.usa.plan.offline.v1';
export const MAX_AGE=7*24*60*60*1000;
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=bytes=>btoa(Array.from(bytes,x=>String.fromCharCode(x)).join(''));
const un64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
export async function derive(phrase,salt){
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

// V2 : base serveur et document local dans le même coffre authentifié.
import {normalizePlan} from '../modules/preparation/model.js?v=0.8.18';
export const VALID_DAYS=[7,14,30];
const DAY=86400000;
export function makeOfflineDraft(snapshot,owner,days=7,now=Date.now()){
 if(!VALID_DAYS.includes(days))throw Error('Durée de validité incorrecte.');
 if(typeof owner!=='string'||!owner||owner.length>100)throw Error('Compte incorrect.');
 if(!Number.isInteger(snapshot.revision)||snapshot.revision<1||typeof snapshot.updated_at!=='string')throw Error('Révision invalide.');
 const document=normalizePlan(snapshot.document);
 return {owner,base:{document,revision:snapshot.revision,updated_at:snapshot.updated_at},document:structuredClone(document),created:now,expires:now+days*DAY,days,lastSync:now};
}
export function normalizeDraft(d){
 if(!d||typeof d.owner!=='string'||!d.owner||d.owner.length>100||!Number.isInteger(d.base?.revision)||d.base.revision<1||typeof d.base.updated_at!=='string'||!VALID_DAYS.includes(d.days)||!Number.isFinite(d.created)||d.expires!==d.created+d.days*DAY||!Number.isFinite(d.lastSync))throw Error('Coffre local invalide.');
 return {...d,base:{document:normalizePlan(d.base.document),revision:d.base.revision,updated_at:d.base.updated_at},document:normalizePlan(d.document)};
}
export async function encryptDraft(draft,phrase){
 if(typeof phrase!=='string'||phrase.length<12||phrase.length>256)throw Error('Phrase secrète : 12 à 256 caractères.');
 const d=normalizeDraft(draft),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(phrase,salt);
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('loulous-offline-v2')},key,enc.encode(JSON.stringify(d)));
 return JSON.stringify({v:2,salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(data))});
}
export async function decryptDraft(raw,phrase,{now=Date.now(),allowExpired=false}={}){
 if(typeof raw!=='string'||raw.length>1000000||typeof phrase!=='string'||phrase.length<12||phrase.length>256)throw Error('Coffre local invalide.');
 let obj;try{obj=JSON.parse(raw)}catch{throw Error('Coffre local invalide.');}
 if(obj.v!==2||typeof obj.data!=='string')throw Error('Ancienne copie en lecture seule : recrée-la en ligne pour modifier.');
 let d;
 try{
  const salt=un64(obj.salt),iv=un64(obj.iv);if(salt.length!==16||iv.length!==12)throw Error();
  const key=await derive(phrase,salt);
  d=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:enc.encode('loulous-offline-v2')},key,un64(obj.data))));
 }catch{throw Error('Phrase secrète incorrecte ou copie endommagée.');}
 d=normalizeDraft(d);
 if(now<d.created)throw Error('Horloge de l’appareil incorrecte.');
 if(!allowExpired&&now>=d.expires)throw Error('Copie expirée : reconnecte-toi pour récupérer les modifications. Rien n’a été effacé.');
 return d;
}
export function offlineVersion(raw){try{return JSON.parse(raw)?.v||0}catch{return 0}}
export const draftLock=fn=>globalThis.navigator?.locks?.request?navigator.locks.request(OFFLINE_KEY,fn):fn();
export function compareStoreOffline(expected,next){
 if(readOfflineSnapshot()!==expected)throw Error('La copie a changé dans un autre onglet. Déverrouille-la à nouveau.');
 storeOfflineSnapshot(next);
}
