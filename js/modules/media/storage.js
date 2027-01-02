import {Auth} from '../../services/auth.js?v=0.9.12';
import {create as el} from '../../utils/dom.js?v=0.9.12';
import {formatBytes as fmt} from './compression.js?v=0.9.12';
export const MAX=9000000000;
export function usage(data,key){
 const rows=data.groups.filter(g=>key==='global'||g.owner===key||g.kind===key);
 return rows.reduce((a,g)=>{a.bytes+=g.main+g.thumbs;a.thumbs+=g.thumbs;a.count+=g.amount;if(g.state!=='ready')a.pending+=g.main+g.thumbs;return a},{bytes:key==='global'?data.baseline:0,thumbs:0,count:0,pending:0});
}
export function threshold(n,cap){return [100,90,75,50].find(t=>n*100>=cap*t)||0}
function button(t,fn){const b=el('button','btn outline',t);b.type='button';b.onclick=fn;return b}
export function storage(host,s,members,refresh){
 const panel=el('section','media-panel'),body=el('div'),status=el('p');status.role='status';
 const names=new Map([['global','Ensemble du stockage'],['photo','Photographies'],['video','Vidéos'],['audio','Audio'],...members.map(m=>[m.id,m.name+' · '+m.id.slice(0,6)])]);
 const name=k=>names.get(k)||'Ancien compte';
 let busy=false;
 panel.append(el('h3','','Volumes et plafonds'),status,body);host.replaceChildren(panel);
 async function load(action='capacity',payload={}){
 if(busy||!s.alive)return;busy=true;status.textContent='Contrôle en cours…';
 try{
 const d=await Auth.media(action,payload);if(!s.alive||!panel.isConnected)return;
 if(action==='setcap'){await refresh();return}
 body.replaceChildren();const total=usage(d,'global');
 status.textContent='Base initiale '+fmt(d.baseline)+' · Miniatures '+fmt(total.thumbs)+' · En attente '+fmt(total.pending);
 if(action==='inventory'){
 const gap=d.total-total.bytes;
 body.append(el('p','',d.versions+' versions B2 · '+fmt(d.total)+' · '+(gap?'Écart B2 − registre de '+(gap>0?'+':'−')+Math.abs(gap).toLocaleString('fr-FR')+' octets. Vérifie les transferts avant toute intervention.':'Volumes identiques.')));
 }
 if(d.initialized)body.append(button('Comparer avec Backblaze',()=>load('inventory')));
 body.append(el('p','','Volumes en Mo décimaux, miniatures comprises. Un plafond à zéro bloque les nouveaux envois. Aucun fichier existant ne sera effacé.'));
 for(const [key,title] of names){
 const g=usage(d,key),cap=d.caps[key]??MAX,t=threshold(g.bytes,cap);
 const row=el('div','cap-row'),input=el('input'),meter=el('progress'),hint=el('small');
 meter.max=cap||1;meter.value=Math.min(g.bytes,cap);input.type='number';input.min=0;input.max=9000;input.step='any';input.value=String(cap/1e6);input.setAttribute('aria-label','Plafond en Mo · '+title);
 const preview=()=>{const v=Math.round(input.valueAsNumber*1e6);hint.textContent=!(v>=0&&v<=MAX)?'Entre 0 et 9 000 Mo':v<=g.bytes?'Nouveaux transferts bloqués':'Disponible sur ce plafond · '+fmt(v-g.bytes)};
 input.oninput=preview;preview();
 row.append(el('strong','',title),el('span','',g.count+' médias · '+fmt(g.bytes)+' / '+fmt(cap)+(t===100?' · Bloqué':t?' · Alerte '+t+' %':'')),meter,input,hint,button('Appliquer',()=>{
 const ceiling=Math.round(input.valueAsNumber*1e6);
 if(ceiling>=0&&ceiling<=MAX&&ceiling!==cap&&confirm(title+' · appliquer '+input.value+' Mo ? '+hint.textContent))load('setcap',{scope:key,previous:cap,ceiling});
 }));body.append(row)
 }
 for(const [title,rows] of [['Transferts à vérifier · 50 plus anciens',d.pending],['10 médias les plus volumineux',d.largest],['20 derniers changements',d.changes]]){
 const det=el('details');det.append(el('summary','',title+' ('+rows.length+')'));
 for(const x of rows)det.append(el('p','',new Date(x.stamp||x.created_at).toLocaleString('fr-FR')+' · '+(x.scope?name(x.scope)+' · '+fmt(x.ceiling):name(x.owner)+' · '+name(x.kind)+' · '+fmt(x.size)+' · '+({pending:'En cours',ready:'Confirmé',uncertain:'Incertain'}[x.state])+' · '+x.id)));
 body.append(det);
 }
 }catch{status.textContent='Contrôle non confirmé. Actualise les données et vérifie la fonction media-photos.'}
 finally{busy=false}
 }
 void load();
}
