import {derive} from '../../services/offline.js?v=0.9.12';
import {validateDraft} from './offline-model.js?v=0.9.12';
export const GAMES_SIGNAL='loulous.games.vault.changed';
const DB='loulous-games-vault',STORE='private',KEY='pack',enc=new TextEncoder(),dec=new TextDecoder(),aad=enc.encode('loulous-games-pack-v1');
const b64=b=>{let s='';for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(s)},un64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
function phraseCheck(p){if(typeof p!=='string'||p.length<12||p.length>256)throw Error('Phrase secrète : 12 à 256 caractères.')}
export async function makeGamesKey(phrase){phraseCheck(phrase);const salt=crypto.getRandomValues(new Uint8Array(16));return {salt:b64(salt),key:await derive(phrase,salt)}}
export async function encryptGames(d,k){validateDraft(d);const bytes=enc.encode(JSON.stringify(d));if(bytes.length>1000000)throw Error('Coffre trop volumineux. Synchronise puis renouvelle le pack.');const iv=crypto.getRandomValues(new Uint8Array(12));return JSON.stringify({v:1,salt:k.salt,iv:b64(iv),data:b64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},k.key,bytes)))})}
export async function decryptGames(raw,phrase){phraseCheck(phrase);if(typeof raw!=='string'||raw.length>1400000)throw Error('Coffre absent ou invalide.');try{const o=JSON.parse(raw),salt=un64(o.salt),iv=un64(o.iv);if(o.v!==1||salt.length!==16||iv.length!==12)throw Error();const k={salt:o.salt,key:await derive(phrase,salt)};const data=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},k.key,un64(o.data))));return {draft:validateDraft(data),key:k}}catch{throw Error('Phrase incorrecte ou coffre endommagé.')}}
function dbc(){return new Promise((resolve,reject)=>{if(!globalThis.indexedDB){reject(Error('IndexedDB indisponible.'));return}const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Stockage bloqué.'));r.onsuccess=()=>resolve(r.result)})}
function signal(){try{localStorage.setItem(GAMES_SIGNAL,crypto.randomUUID())}catch{}}
export async function readGamesVault(){const db=await dbc();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),r=tx.objectStore(STORE).get(KEY);tx.oncomplete=()=>{db.close();resolve(r.result??null)};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error||Error('Lecture impossible.'))}})}
export async function writeGamesVault(expected,next,alive=()=>true){
 const db=await dbc();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite'),st=tx.objectStore(STORE),req=st.get(KEY);let err;req.onsuccess=()=>{if(!alive()||(req.result??null)!==expected){err=Error('Coffre verrouillé ou modifié ailleurs.');tx.abort();return}if(next===null)st.delete(KEY);else st.put(next,KEY)};tx.oncomplete=()=>{db.close();signal();resolve(next)};tx.onabort=tx.onerror=()=>{db.close();reject(err||tx.error||Error('Enregistrement impossible.'))}})
}
export async function clearGamesVault(){const raw=await readGamesVault();if(raw!==null)await writeGamesVault(raw,null)}
export async function saveGames(expected,d,key,alive){const raw=await encryptGames(d,key);return writeGamesVault(expected,raw,alive)}
const BLOCK='loulous.games.vault.blocked';
export function gamesBlocked(){try{return localStorage.getItem(BLOCK)==='1'}catch{return false}}
export function setGamesBlocked(blocked){try{if(blocked)localStorage.setItem(BLOCK,'1');else localStorage.removeItem(BLOCK);signal()}catch{}}
