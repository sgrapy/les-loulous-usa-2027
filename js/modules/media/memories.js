import {pinChoice,pinSettings} from './pin-choice.js?v=0.9.12';
import {pins,gpxForm} from './memory-tools.js?v=0.9.12';
import {geo,weather,locationOf,cleanDigest} from './photo-geo.js?v=0.9.12';
import {compressPhoto} from './compression.js?v=0.9.12';
import {create as el} from '../../utils/dom.js?v=0.9.12';
import {Auth} from '../../services/auth.js?v=0.9.12';
import {loadEngine,mapStyle} from '../cartography/providers.js?v=0.9.12';
import {encryptSnapshot,decryptSnapshot} from '../../services/offline.js?v=0.9.12';
import {nearestDestination,DESTINATIONS} from './stickers-model.js?v=0.9.12';
import {inspect,point} from './exif.js?v=0.9.12';
const sessions=new WeakMap();
export function records(owner){
 if(!sessions.has(owner))sessions.set(owner,new Map());
 return sessions.get(owner);
}
function button(label,fn){const b=el('button','btn outline',label);b.type='button';b.onclick=fn;return b}
export async function memories(box,s,owner,initial){
 const db=records(owner),msg=el('p','media-status','Chargement des photos…');msg.role='status';box.append(msg);
 let photos;
 try{photos=(await Auth.media('list')).photos.filter(p=>p.state==='ready')}catch{msg.textContent='Photothèque inaccessible. Vérifie ta connexion et tes droits.';return}
 if(!s.alive)return;
 if(!photos.length){msg.textContent='Envoie une première photo privée pour la localiser.';return}
 try{
  const all=await geo('list',null);if(!s.alive)return;
  db.clear();const seen=new Set(photos.map(p=>p.id));for(const [id,r] of Object.entries(all)){db.set(id,r);if(!seen.has(id))photos.push({id,...r})}
 }catch{msg.textContent='Impossible de lire la carte privée. Vérifie la migration 0.8.26 et les droits.';return}
 const meteo=el('p'),batch=el('p'),batchLabel=el('label','','Retrouver les positions depuis plusieurs JPEG originaux'),batchFiles=el('input');
 batchFiles.type='file';batchFiles.multiple=true;batchFiles.accept='image/jpeg';batchLabel.append(batchFiles);
 batchFiles.onchange=async()=>{
  let found=0,done=0;const files=Array.from(batchFiles.files);batchFiles.value='';
  batchFiles.disabled=true;
  for(const f of files){
   if(!s.alive)return;
   try{
    const loc=locationOf(await inspect(f));
    if(loc){
     const c=await compressPhoto(f),digest=await cleanDigest(c.main);
     if(!s.alive)return;
     const result=await geo('match',null,{...loc,digest});
     if(result){db.set(result.id,result.record);found++}
    }
   }catch{}
   batch.textContent=++done+' / '+files.length+' · '+found+' correspondance(s) · '+(done-found)+' sans GPS, sans correspondance ou en erreur.';
  }
  batchFiles.disabled=false;draw();if(s.alive)open(pick.value);
 };
 const form=el('div','memory-form'),panel=el('div','media-panel'),mapBox=el('div','memory-map'),preview=el('div','memory-preview'),details=el('p'),list=el('div','media-controls');
 function field(label,type,parent=form){
 const l=el('label','',label),i=el(type==='select'?'select':'input');if(type!=='select')i.type=type;l.append(i);parent.append(l);return i;
 }
 const pick=field('Photo privée','select'),file=field('Relire le JPEG original sur cet appareil','file'),title=field('Légende','text'),date=field('Heure de prise de vue sur l’appareil','datetime-local'),city=field('Destination','select'),lat=field('Latitude','number'),lon=field('Longitude','number');
 file.accept='image/jpeg';title.maxLength=120;date.step=1;lat.step=lon.step='any';
 photos.forEach((p,i)=>pick.add(new Option((i+1)+' · '+new Date(p.created_at).toLocaleString('fr-FR')+' · '+p.width+' × '+p.height,p.id)));
 city.add(new Option('Autre lieu',''));for(const [name] of DESTINATIONS)city.add(new Option(name,name));
 let map,engine,markers=[],source='',meta={},revision=0;
 s.cancel=()=>map?.remove();
 function locate(p,origin){
 lat.value=p?.lat??'';lon.value=p?.lon??'';source=origin;
 const near=p&&nearestDestination(p.lat,p.lon,50);city.value=near?.city||'';
 msg.textContent=p?origin+(near?' · près de '+near.city:'')+' · vérifie puis valide.':'Position inconnue. Choisis une ville ou clique sur la carte.';
 }
 function showMeta(){
 details.textContent=Object.entries({Marque:meta.make,Modèle:meta.model,ISO:meta.iso,'Focale (mm)':meta.focal,Ouverture:meta.aperture,'Exposition (s)':meta.exposure,'Altitude (m)':meta.altitude,Orientation:meta.orientation,'Décalage UTC':meta.offset}).filter(([,v])=>v!=null).map(([k,v])=>k+' '+v).join(' · ')||'Aucune donnée technique disponible.';
 }
 function read(m){meta=m;date.value=m.date||'';showMeta();locate(point(m.lat,m.lon),'EXIF')}
 const sharing=pinChoice();
 async function open(id,center=true){
 const stamp=++revision;pick.value=id;preview.replaceChildren();file.value='';
 const r=db.get(id)||{};sharing.select(id,r);title.value=r.title||'';read(r.meta||{});
 if(r.saved){date.value=r.date||'';locate(r,r.source);city.value=r.city||'';msg.textContent='Position validée · '+r.source;if(center)map?.jumpTo({center:[r.lon,r.lat],zoom:12})}
 meteo.textContent=r.saved?'Recherche météo…':'GPS absent ou non enregistré.';
 if(r.saved)weather(r,r.date.slice(0,10),r.date.slice(11,16),'').catch(()=>null).then(m=>{
  if(s.alive&&stamp===revision)meteo.textContent=m?'Open-Meteo · '+m.temp+' °C · '+m.sky+' · estimation horaire':'Météo indisponible pour cette date ou ce lieu.';
 });
 try{const x=await Auth.media('read',{id,thumbnail:true});if(!s.alive||revision!==stamp)return;const img=el('img');img.alt='Photo sélectionnée';img.referrerPolicy='no-referrer';img.src=x.url;preview.append(img)}catch{if(stamp===revision)preview.textContent='Miniature indisponible.'}
 }
 pick.onchange=()=>open(pick.value);
 file.onchange=async()=>{const f=file.files[0],stamp=revision;if(!f)return;const m=await inspect(f);if(s.alive&&stamp===revision){read(m);if(!Object.keys(m).length)msg.textContent='EXIF absent ou illisible. Saisie manuelle disponible.'}};
 city.onchange=()=>{const d=DESTINATIONS.find(x=>x[0]===city.value);if(d)locate({lat:d[2],lon:d[3]},'Centre-ville approximatif')};
 lat.oninput=lon.oninput=()=>{source='Saisie manuelle';city.value=''};
 const filters=el('div','memory-form'),day=field('Filtrer par date','date',filters),query=field('Ville ou légende','search',filters);
 let visible=[];
 function refreshPins(){markers.forEach(m=>m.remove());markers=map&&s.alive?pins(map,engine,visible,open):[]}
 const nav=el('div','media-controls');
 for(const [name,step] of [['← Précédente',-1],['Suivante →',1]])nav.append(button(name,()=>{
  if(visible.length)open(visible[(visible.findIndex(r=>r.id===pick.value)+step+visible.length)%visible.length].id)
 }));
 function draw(fit=true){
 visible=[];
 markers.forEach(m=>m.remove());markers=[];list.replaceChildren();const pts=[];
 for(const p of [...photos].sort((a,b)=>(db.get(a.id)?.date||"").localeCompare(db.get(b.id)?.date||""))){
 const r=db.get(p.id);if(!r?.saved||day.value&&!r.date.startsWith(day.value)||!(r.city+' '+r.title).toLowerCase().includes(query.value.toLowerCase()))continue;
 const label=(r.date.slice(0,10)+' '+(r.title||r.city||'Photo')).trim();pts.push([r.lon,r.lat]);
 list.append(button(pts.length+' · '+label,()=>open(p.id)));
 visible.push({...r,id:p.id,label});
 }
 if(map)refreshPins();
 if(!pts.length)list.append(el('p','','Aucun souvenir localisé pour cette sélection.'));
 if(map&&fit&&pts.length){const bounds=new engine.LngLatBounds();pts.forEach(p=>bounds.extend(p));map.fitBounds(bounds,{padding:50,maxZoom:13,duration:0})}
 }
 day.onchange=query.oninput=()=>draw();
 const save=button('Valider la position',async()=>{
 const p=point(lat.value,lon.value),id=pick.value;if(!p){msg.textContent='Vérifie les deux coordonnées.';return}
 try{const result=await geo('save',id,{...p,source:source||'Manuel',title:title.value.trim(),date:date.value,city:city.value});
 if(!s.alive)return;db.set(id,result.record);draw();if(id===pick.value)open(id)}
 catch{msg.textContent='Position non enregistrée.'}
 });
 const remove=button('Effacer la fiche',async()=>{
 const id=pick.value;if(!confirm('Supprimer la localisation privée et sa fiche sans effacer la photo ?'))return;
 try{await geo('delete',id);db.delete(id);if(s.alive){draw();if(id===pick.value)open(id)}}catch{msg.textContent='Suppression non confirmée.'}
 });
 const launch=button('Ouvrir la carte',async()=>{
 launch.disabled=true;
 try{engine=await loadEngine();if(!s.alive)return;mapBox.hidden=false;map=new engine.Map({container:mapBox,style:mapStyle('road'),center:[-120,41],zoom:4});
 map.addControl(new engine.NavigationControl());map.on('moveend',refreshPins);map.on('click',e=>{if(!e.originalEvent.target.closest('.memory-pin'))locate(point(e.lngLat.lat,e.lngLat.wrap().lng),'Carte')});draw();
 }catch{launch.disabled=false;mapBox.hidden=true;msg.textContent='Carte indisponible. Vérifie MapLibre et le réseau. La liste reste disponible.'}
 });
 mapBox.hidden=true;
 panel.append(el('h3','','Copie privée valable 7 jours'),el('p','','Les fiches GPS enregistrées restent dans ton compte. Garde le fichier chiffré et sa phrase pour les rouvrir avec ce compte. Les images ne sont pas incluses.'));
 const pass=field('Phrase secrète de 12 à 256 caractères','password',panel);pass.autocomplete='new-password';
 const backup=button('Exporter les fiches validées',async()=>{
 try{const rows=photos.filter(p=>db.get(p.id)?.saved).map(p=>[p.id,db.get(p.id)]);if(!rows.length)throw Error();
 const raw=await encryptSnapshot({owner:owner.id,rows},pass.value);if(!s.alive)return;if(raw.length>500000)throw Error();
 const a=el('a');a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.download='souvenirs-prives.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);pass.value='';msg.textContent='Export lancé. Vérifie le fichier téléchargé.'}catch{msg.textContent='Vérifie la phrase, la présence de fiches et la taille de la copie (500 ko maximum).'}
 });panel.append(backup);
 const restore=field('Importer une copie chiffrée','file',panel);
 restore.onchange=async()=>{try{const f=restore.files[0];if(!f||f.size>500000)throw Error();const {snapshot:x}=await decryptSnapshot(await f.text(),pass.value);if(!s.alive)return;
 if(!owner.id||x.owner!==owner.id||!Array.isArray(x.rows))throw Error();
 const rows=x.rows.filter(([id,r])=>photos.some(p=>p.id===id)&&r.saved&&point(r.lat,r.lon)&&['date','city','source','title'].every(k=>typeof r[k]==='string'));
 if(rows.length&&confirm('Restaurer '+rows.length+' fiche(s) et remplacer les fiches correspondantes en mémoire ?')){for(const [id,r] of rows)db.set(id,{...r,...point(r.lat,r.lon)});draw();open(rows[0][0])}else if(!rows.length)msg.textContent='Aucune photo correspondante.';
 }catch{msg.textContent='Copie invalide, expirée, autre compte ou phrase incorrecte.'}finally{pass.value='';restore.value=''}};
 box.append(el('p','','Coordonnées privées par défaut. Open-Meteo reçoit la position arrondie au dixième de degré. La carte charge les fonds OpenFreeMap de la zone consultée.'),preview,nav,meteo,form,details,save,remove,pinSettings(()=>open(pick.value,false)),sharing.box,launch,mapBox,filters,list,batchLabel,batch,panel);
 gpxForm(box,(fix,when)=>{date.value=when;locate(fix,'GPX estimé');map?.jumpTo({center:[fix.lon,fix.lat],zoom:14});markers.push(...(map?[new engine.Marker().setLngLat([fix.lon,fix.lat]).addTo(map)]:[]))});
 draw();const id=photos.find(p=>p.id===initial)?.id||photos.find(p=>db.has(p.id))?.id||photos[0].id;
 open(id);await launch.onclick();if(initial&&map&&db.has(id)){const r=db.get(id);map.jumpTo({center:[r.lon,r.lat],zoom:13})}
}
