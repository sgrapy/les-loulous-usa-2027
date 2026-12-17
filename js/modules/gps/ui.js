import {styleChoices,styles} from '../cartography/providers.js?v=0.6.12';
import {create} from '../../utils/dom.js?v=0.6.12';
import {field,selectField,button,statusNode} from '../../components/account-ui.js?v=0.6.12';
import {profile} from '../../core/session.js?v=0.6.12';
import {Auth} from '../../services/auth.js?v=0.6.12';
import {normalize,MODES} from '../trips/model.js?v=0.6.12';
import {newTrack,fix,appendFix,metrics,compare,deviation} from './model.js?v=0.6.12';
import {importGPX,exportGPX} from './formats.js?v=0.6.12';
import {openVault,hasVault,removeVault} from './vault.js?v=0.6.12';
import {makeGPSMap} from './map.js?v=0.6.12';
let dispose=null,leave=null;
export const mayLeaveGPS=()=>!leave||leave();
export const gpsOpen=()=>!!dispose;
export function disposeGPS(){dispose?.();dispose=null;leave=null}
const el=(tag,t,cls='')=>create(tag,cls,t);
const km=n=>(n/1000).toFixed(2)+' km';
const mins=n=>n===null?'inconnue':Math.floor(n/3600)+' h '+Math.floor(n%3600/60)+' min';
const localDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
export function renderGPS(box){
 disposeGPS();const uid=profile?.id;
 if(!profile?.active||!['administrator','super_admin'].includes(profile.role))return;
 let closed=false,vault=null,track=null,current=null,watch=null,epoch=0,mode='idle',fresh=true,planned=null,map=null,mapPending=false,follow=false,queue=Promise.resolve(),pending=0,failed=false,busy=false,routes=[];
 const authorized=()=>profile?.id===uid&&profile?.active&&['administrator','super_admin'].includes(profile.role);
 const live=()=>!closed&&box.isConnected&&authorized();
 const say=s=>{if(live())status.textContent=s};
 const guard=fn=>async()=>{if(!live()||busy)return;try{await fn()}catch(e){say(e.message||'Opération impossible.')}};
 const connection=el('p','','hint');
 const status=statusNode(),saveMsg=el('p','','hint'),layout=el('div','','gps-layout'),panel=el('section','','account-panel gps-controls'),mapPanel=el('section','','account-panel'),statsPanel=el('div','','gps-metrics'),pos=el('p','','gps-position'),mapEl=el('div','','trip-map'),controls=el('div','','gps-actions');
 box.append(el('h2','GPS et trajet réalisé'),el('p','Suivi personnel : aucune position ni trace envoyée à Supabase ou Backblaze. Consultation à l’arrêt ou par un passager.','hint'),status,connection,layout);
 layout.append(panel,mapPanel);mapPanel.append(el('h3','Prévu / réalisé'),el('p','Orange pointillé : prévu · Bleu : réalisé · Point bleu : position actuelle.','hint'),mapEl,statsPanel);
 mapEl.hidden=true;
 const [phraseL,phrase]=field('Phrase secrète du brouillon local','input',{type:'password',minLength:12,maxLength:256,autocomplete:'off'});
 const [modeL,transport]=selectField('Transport',Object.entries(MODES),'car');
 const [dateL,date]=field('Journée','input',{type:'date',value:localDate()});
 const [routeL,route]=selectField('Itinéraire prévu',[['','Aucun']],'');
 const [fileL,file]=field('Importer un relevé GPX privé (2 Mo / 5 000 points)','input',{type:'file',accept:'.gpx'});
 const enable=button('Ouvrir / créer le brouillon',guard(async()=>{busy=true;try{const opened=await openVault(uid,phrase.value);if(!live())return;vault=opened;track=opened.track||newTrack(transport.value,date.value);transport.value=track.mode;date.value=track.date;mode='idle';fresh=true;if(!opened.track)persist();say('Brouillon déverrouillé. Le GPS reste arrêté.');draw();}finally{phrase.value='';busy=false}}));
 const start=button('Démarrer l’enregistrement',guard(()=>{if(!vault)throw Error('Déverrouille le brouillon.');if(!confirm('Autoriser le GPS et enregistrer les points sur cet appareil, sans partage ?'))return;startWatch('record')}));
 const locate=button('Afficher ma position (sans enregistrer)',guard(()=>{if(!confirm('Autoriser la position GPS locale, sans enregistrer ?'))return;startWatch('locate')}),'btn outline');
 const pause=button('Pause',guard(()=>{stopWatch();mode='paused';draw();say('En pause. Aucun point ne sera ajouté.')}),'btn outline');
 const resume=button('Reprendre',guard(()=>startWatch('record')));
 const stop=button('Arrêter le GPS',guard(async()=>{stopWatch();current=null;mode='idle';draw();await queue;say(failed?'GPS arrêté ; sauvegarde non confirmée. Exporte la trace.':'GPS arrêté. Brouillon conservé sur cet appareil.')}),'btn outline');
 const erase=button('Effacer le brouillon local',guard(async()=>{if(!confirm('Supprimer définitivement la trace personnelle sur cet appareil ?'))return;stopWatch();busy=true;try{await queue;removeVault(uid);vault=null;track=null;current=null;mode='idle';failed=false;draw();say('Brouillon effacé.')}finally{busy=false}}),'btn outline');
 const save=button('Réessayer la sauvegarde',guard(()=>persist()),'btn outline');
 const exp=button('Exporter GPX',guard(()=>{if(!track||!metrics(track).points)throw Error('Aucun point à exporter.');if(!confirm('Le fichier GPX contient des coordonnées et éventuellement des heures en clair. Le conserver en lieu sûr ?'))return;const u=URL.createObjectURL(new Blob([exportGPX(track)],{type:'application/gpx+xml'})),a=document.createElement('a');a.href=u;a.download='trajet-prive-'+track.date+'.gpx';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}),'btn outline');
 const [mapStyleL,mapStyle]=selectField('Fond GPS',styleChoices,'road');
 const showMap=button('Afficher le fond cartographique',guard(async()=>{if(map||mapPending)return;if(!confirm(styles[mapStyle.value].provider+' reçoit des requêtes de tuiles pouvant révéler la zone affichée. Aucun point GPS exact n’est envoyé volontairement. Continuer ?'))return;mapPending=true;mapEl.hidden=false;try{const m=await makeGPSMap(mapEl,live,()=>say('Fond partiellement indisponible ; le GPS reste indépendant.'),mapStyle.value);if(!live()){m?.remove();return}map=m;map?.update(track,planned?.result,current,true);showMap.disabled=true;mapStyle.disabled=true;}catch{say('Carte indisponible. Le GPS reste utilisable.')}finally{mapPending=false}}),'btn outline');
 const recenter=button('Recentrer GPS',guard(()=>map?.center()),'btn outline');
 const [followL,followBox]=field('Suivre ma position sur la carte','input',{type:'checkbox'});
 followBox.onchange=()=>{follow=followBox.checked;if(follow)map?.center()};
 controls.append(locate,start,pause,resume,stop,save,exp,erase);
 panel.append(phraseL,enable,modeL,dateL,routeL,controls,pos,saveMsg,fileL);
 mapPanel.append(mapStyleL,showMap,recenter,followL);
 function persist(){
  if(!vault||!track)return;
  const snapshot=structuredClone(track),target=vault;
  pending++;saveMsg.textContent='Sauvegarde chiffrée en cours…';
  queue=queue.then(async()=>{if(!live()||vault!==target)return;try{await target.save(snapshot,()=>live()&&vault===target);failed=false}catch{failed=true;if(live()){stopWatch();mode='paused';draw();say('Sauvegarde locale impossible : exporte le GPX avant de quitter.')}}}).finally(()=>{pending--;if(live()){saveMsg.textContent=failed?'Sauvegarde NON confirmée.':pending?'Sauvegarde en cours…':'Brouillon chiffré enregistré.';save.hidden=!failed}});
  return queue;
 }
 function stopWatch(){epoch++;if(watch!==null){navigator.geolocation?.clearWatch(watch);watch=null}fresh=true}
 function startWatch(next){
  if(!navigator.geolocation)throw Error('GPS indisponible : HTTPS et autorisation nécessaires.');
  if(next==='record'&&!vault)throw Error('Déverrouille le brouillon.');
  stopWatch();mode=next;current=null;const generation=epoch;draw();say('Attente d’une position GPS…');
  try{watch=navigator.geolocation.watchPosition(raw=>{
   if(!live()||generation!==epoch)return;
   const x=fix(raw);if(!x||Math.abs(Date.now()-x.t)>120000){say('Position invalide ou trop ancienne.');return}
   current=x;
   if(mode==='record'){
    const result=appendFix(track,x,fresh);
    if(result==='added'){fresh=false;persist();say('Enregistrement GPS actif.')}
    else if(result==='full'){stopWatch();mode='paused';say('Limite de 5 000 points atteinte. Exporte puis efface la trace avant de continuer.')}
    else if(result==='accuracy')say('Précision insuffisante : point non enregistré.');
    else if(result==='jump'){fresh=true;say('Saut GPS incohérent ignoré ; nouveau segment au prochain point.')}
   }else say('Position affichée, non enregistrée.');
   draw();if(follow)map?.center();
  },e=>{if(!live()||generation!==epoch)return;fresh=true;if(e.code===1){stopWatch();mode='idle';current=null}say(e.code===1?'Autorisation GPS refusée.':e.code===2?'Position indisponible.':'GPS : délai dépassé.');draw()},{enableHighAccuracy:true,maximumAge:0,timeout:20000})}catch(e){stopWatch();mode='idle';draw();throw e}
 }
 function draw(){
  if(!live())return;
  const recording=mode==='record',watching=recording||mode==='locate',locked=!vault;
  phraseL.hidden=!locked;enable.hidden=!locked;
  enable.textContent=hasVault(uid)?'Déverrouiller le brouillon':'Créer le brouillon chiffré';
  start.disabled=locked||watching||mode==='paused';locate.disabled=watching||mode==='paused';pause.disabled=!recording;resume.disabled=locked||mode!=='paused';stop.disabled=mode==='idle';
  transport.disabled=!locked&&!!metrics(track).points||watching;date.disabled=transport.disabled;
  file.disabled=locked||watching||mode==='paused';exp.disabled=locked||!metrics(track).points;save.hidden=!failed;
  connection.textContent=globalThis.navigator?.onLine===false?'Hors connexion : GPS local uniquement. Garde cette page ouverte.':'En ligne · aucune synchronisation GPS automatique.';
  pos.textContent=current?'Dernier GPS à '+new Date(current.t).toLocaleTimeString()+' : '+current.p[1].toFixed(5)+', '+current.p[0].toFixed(5)+' · ±'+Math.round(current.a)+' m'+(current.v===null?'':' · '+(current.v*3.6).toFixed(1)+' km/h')+(current.z===null?'':' · alt. '+Math.round(current.z)+' m')+(current.h===null?'':' · cap '+Math.round(current.h)+'°'):'Aucune position actuelle.';
  statsPanel.replaceChildren();if(track){const m=metrics(track);statsPanel.append(el('p',m.points+' points · '+track.segments.length+' segment(s)'),el('p','Distance mesurée : '+km(m.meters)),el('p','Durée des segments : '+mins(m.seconds)),el('p','Vitesse moyenne : '+(m.seconds>0?(m.meters/m.seconds*3.6).toFixed(1)+' km/h':'inconnue')),el('p','Vitesse max mesurée : '+(m.maxSpeed===null?'inconnue':(m.maxSpeed*3.6).toFixed(1)+' km/h')),el('p','Dénivelé positif brut : '+(m.ascent===null?'inconnu':Math.round(m.ascent)+' m')));const c=compare(track,planned?.result);if(c)statsPanel.append(el('p','Prévu : '+km(c.planned)+' · Réalisé : '+km(c.actual)+' · Écart : '+(c.delta>=0?'+':'')+km(c.delta)),el('p','Durée prévue : '+mins(c.plannedSeconds)+' · Réalisée : '+mins(c.actualSeconds)))}
  if(current&&planned){const d=deviation(current.p,planned.result.coordinates);if(d!==null)statsPanel.append(el('p','Écart géométrique au trajet : '+Math.round(d)+' m'+(d>Math.max(150,current.a*2)?' — hors tracé probable':'')));}
  map?.update(track,planned?.result,current);
 }
 transport.onchange=()=>{if(track&&!metrics(track).points){track.mode=transport.value;persist()}};
 date.onchange=()=>{if(track&&!metrics(track).points&&/^\d{4}-\d{2}-\d{2}$/.test(date.value)){track.date=date.value;persist()}};
 route.onchange=()=>{planned=routes.find(r=>r.id===route.value)||null;draw();map?.update(track,planned?.result,current,true)};
 file.onchange=guard(async()=>{const f=file.files?.[0];if(!f||!vault)return;if(f.size>2000000)throw Error('2 Mo maximum.');const next=importGPX(await f.text(),transport.value,date.value);if(!live()||!vault||mode!=='idle')return;if(!confirm('Remplacer le brouillon local par la trace GPX ?'))return;track=next;current=null;persist();draw();say('Trace importée. Aucun envoi au serveur.');file.value=''});
 const connectionChanged=()=>draw();
 const visibilityChanged=()=>{if(document.hidden&&(mode==='record'||mode==='locate')){stopWatch();mode=vault?'paused':'idle';current=null;draw();say('GPS suspendu lorsque la page est masquée. Reprends manuellement.')}};
 const unload=e=>{if(pending||mode==='record'||failed){e.preventDefault();e.returnValue=''}};
 window.addEventListener('online',connectionChanged);window.addEventListener('offline',connectionChanged);window.addEventListener('beforeunload',unload);document.addEventListener('visibilitychange',visibilityChanged);
 leave=()=>{if(pending){say('Attends la fin de la sauvegarde avant de quitter.');return false}return !(mode==='record'||failed)||confirm('Quitter le GPS ? Le suivi sera arrêté ; exporte la trace si la sauvegarde a échoué.')};
 dispose=()=>{closed=true;window.removeEventListener?.('online',connectionChanged);window.removeEventListener?.('offline',connectionChanged);window.removeEventListener?.('beforeunload',unload);document.removeEventListener('visibilitychange',visibilityChanged);stopWatch();map?.remove();map=null;vault=null;track=null;current=null;planned=null;routes=[];phrase.value=''};
 draw();say('GPS arrêté. '+(hasVault(uid)?'Brouillon privé disponible.':'Aucun brouillon enregistré.'));
 void Auth.rpc('loulous_routes_get').then(data=>{if(!live())return;routes=normalize(data.document).routes.filter(r=>r.result);for(const r of routes){const o=el('option',r.date+' · '+r.name);o.value=r.id;route.append(o)}}).catch(()=>{if(live())say('Itinéraires prévus indisponibles ; le suivi privé reste utilisable.')});
}
