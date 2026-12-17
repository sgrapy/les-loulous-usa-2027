import {guideRecords,nearbyPlaces} from '../cartography/guide.js?v=0.6.12';
import {create} from '../../utils/dom.js?v=0.6.12';
import {field,selectField,button,statusNode} from '../../components/account-ui.js?v=0.6.12';
import {Auth} from '../../services/auth.js?v=0.6.12';
import {profile} from '../../core/session.js?v=0.6.12';
import {loadPlan} from '../../services/plan.js?v=0.6.12';
import {DAYS,dateLabel} from '../preparation/model.js?v=0.6.12';
import {MODES,newRoute,normalize,coord,routeCoord,point,distance,accessData,normalizeProposals,fromDay,stats,resultFromLine} from './model.js?v=0.6.12';
import {exportTrace} from './formats.js?v=0.6.12';
import {mapsImporter} from './maps-ui.js?v=0.6.12';
import {calculateByLegs} from './long-route.js?v=0.6.12';
import {readDraftBundle,mergeDrafts,pendingUSARoutes,calculateBatch} from './bundle.js?v=0.6.12';
import {makeTripMap} from './map.js?v=0.6.12';
import {makeVisualPanel} from './visual-ui.js?v=0.6.12';
let dispose=null;
export function disposeTrips(){dispose?.();dispose=null}
const action=(t,f)=>button(t,f,'btn outline');
const el=(tag,t,cls='')=>create(tag,cls,t);
const clone=o=>JSON.parse(JSON.stringify(o));
const time=n=>Math.floor(n/60)+' h '+String(n%60).padStart(2,'0');
const error=e=>e.status===404?'Migration SQL v0.6.2 ou fonction route-calculate non installée.':({ORS_NOT_CONFIGURED:'Clé ORS_API_KEY absente dans Supabase.',ROUTE_LIMIT:'Quota quotidien ou délai entre calculs atteint. Réessaie dans quelques secondes ou demain.',ROUTE_CONFLICT:'Conflit de révision : recharge avant de ressaisir.',ORS_NO_ROUTE:'Aucun trajet entre les points accessibles. Vérifie les accès et les options.',ORS_KEY_REJECTED:'Clé ORS non acceptée par le fournisseur.',ORS_TIMEOUT:'Le fournisseur n’a pas répondu dans le délai. Réessaie plus tard.',ORS_INVALID_RESPONSE:'Réponse du fournisseur incorrecte.',ORS_FAILED:'Le fournisseur n’a pas pu calculer ce trajet. Vérifie les étapes, désactive les alternatives ou calcule par tronçons.',ACCESS_DENIED:'Accès refusé.'}[e.code]||e.message||'Erreur réseau.');
export async function renderTrips(box){
 disposeTrips();let closed=false,map=null,doc=null,revision=0,plan=null,r=null,dirty=false,busy=false,pick=false,quickPoint=null,proposals=new Map(),walkPreview=null;
 const uid=profile?.id;const live=()=>!closed&&box.isConnected&&profile?.active&&profile?.id===uid&&['administrator','super_admin'].includes(profile.role);
 dispose=()=>{closed=true;visual.dispose();map?.remove();map=null;r=null;doc=null;plan=null};
 const head=el('div','','module-heading');head.append(el('h2','Trajets et variantes'),el('p','Préparer les déplacements entre les villes : itinéraire, pauses, carburant, parkings et découvertes en chemin.'));
 const msg=statusNode(),layout=el('div','','trip-layout'),left=el('section','','account-panel trip-editor'),right=el('section','','account-panel trip-map-panel'),mapEl=el('div','','trip-map'),summary=el('div','','trip-summary'),list=el('div','','trip-actions'),editor=el('div','','trip-form');
 box.append(head,msg,layout);layout.append(left,right);left.append(list,editor);
 const quick=el('div','','trip-quick-controls'),quickInfo=el('p','Place A puis B sur la carte. Tu pourras déplacer les repères avant de calculer.','hint');
 const quickButton=action('Créer un trajet A → B sur la carte',()=>guard(()=>{
  if(!map)throw Error('Carte indisponible : saisis les coordonnées manuellement.');
  if(r.stops.length&&!confirm('Remplacer les étapes du brouillon uniquement après les deux clics ?'))return;
  resetTransient();pick='ab-start';quickInfo.textContent='Clique sur le point A (départ).';cancelQuick.hidden=false;
 })());
 const cancelQuick=action('Annuler le trajet A → B',()=>guard(()=>{resetTransient();quickInfo.textContent='Placement annulé. Brouillon initial conservé.';})());cancelQuick.hidden=true;
 quick.append(quickButton,cancelQuick,quickInfo);right.append(quick,mapEl);
 const visual=makeVisualPanel(right,uid,{position:(p,f)=>map?.position(p,f),visual:p=>{try{map?.visual(p)}catch{say('Fond indisponible : choisis Liberty.')}},compare:()=>updateMap()});
 right.append(summary);
 function lock(on){busy=on;left.inert=on;summary.inert=on;}
 function say(s){if(live())msg.textContent=s}
 function resetTransient(){pick=false;quickPoint=null;map?.preview(null);cancelQuick.hidden=true;quickInfo.textContent='Place A puis B sur la carte. Tu pourras déplacer les repères avant de calculer.';proposals.clear();walkPreview=null;}
 function setDirty(invalidate=false){if(pick==='ab-start'||pick==='ab-end')resetTransient();dirty=true;if(invalidate){r.result=null;walkPreview=null;}updateMap(false);drawSummary()}
 function updateMap(fit=true){if(r){visual.setRoute(r);map?.update(r,fit,proposals,walkPreview?.result,visual.compare()?doc?.routes.filter(x=>x.date===r.date&&x.id!==r.id&&x.result)||[]:[]);}}
 const mayLeave=()=>!dirty||confirm('Abandonner les changements non enregistrés ?');
 const guard=fn=>async()=>{if(busy||!live())return;try{await fn()}catch(e){if(e.code==='ORS_POINT_NOT_FOUND'){const labels=(e.points||[]).map(i=>r?.stops[i]?.name).filter(Boolean);say('Point non accessible sur le réseau'+(labels.length?' : '+labels.join(', '):'')+'. Recherche un accès routier, choisis un parking ou place un accès manuellement.')}else say(error(e))}};
 async function reload(){if(!mayLeave())return;lock(true);try{const data=await Auth.rpc('loulous_routes_get');if(!live())return;doc=normalize(data.document);revision=data.revision;try{plan=(await loadPlan()).document}catch{plan=null}if(!live())return;r=doc.routes.length?clone(doc.routes[0]):newRoute();resetTransient();dirty=false;draw();say('Synchronisé · révision '+revision+(plan?'':' · carnet indisponible'));}finally{lock(false)}}
 async function commit(remove=false){if(!r||!doc)return;if(pick==='ab-start'||pick==='ab-end')resetTransient();lock(true);try{const next=clone(doc);next.routes=next.routes.filter(x=>x.id!==r.id);if(!remove)next.routes.push(clone(r));normalize(next);const data=await Auth.rpc('loulous_routes_save',{p_document:next,p_revision:revision});if(!live())return;doc=normalize(data.document);revision=data.revision;if(remove){r=doc.routes.length?clone(doc.routes[0]):newRoute();resetTransient();}dirty=false;draw();say('Enregistré · révision '+revision)}finally{lock(false)}}
 function drawSummary(){summary.replaceChildren();if(!r)return;summary.append(el('p','Carte : A / B = départ / arrivée ; repère numéroté = autre lieu ; A1, A2… = accès routier confirmé ; ? = proposition ; tirets = écart indicatif ; vert = marche calculée.'));if(walkPreview){summary.append(el('h3','Accès à pied – '+walkPreview.name),el('p',(walkPreview.result.distance_m/1000).toFixed(2)+' km · '+time(Math.ceil(walkPreview.result.duration_s/60))+' (aller uniquement, non ajouté au total de conduite ni enregistré)'),action('Masquer la marche',guard(()=>{walkPreview=null;updateMap(false);drawSummary()})));}const others=doc?.routes.filter(x=>x.date===r.date&&x.id!==r.id&&x.result)||[];if(others.length){const compare=el('div','','trip-compare');compare.append(el('h3','Autres variantes de la journée'));for(const x of others){const t=stats(x);compare.append(el('p',x.name+' · '+t.km.toFixed(1)+' km · '+(t.travel===null?'durée inconnue':time(t.travel))));}summary.append(compare);}const s=stats(r);if(!s){summary.append(el('p','Aucun tracé calculé ou importé.'));return}
 const src={ors:'Calcul OpenRouteService',imported:'Trace importée',direct:'Distance à vol d’oiseau (indicative)'}[r.result.source];
 summary.append(el('h3',src),el('p',s.km.toFixed(1)+' km · '+s.miles.toFixed(1)+' mi'),el('p',s.travel===null?'Durée non disponible':'Déplacement : '+time(s.travel)+' · journée estimée : '+time(s.total)));
 if(s.travel!==null){const [h,m]=r.departure.split(':').map(Number),end=h*60+m+s.total;summary.append(el('p','Fin estimée (même fuseau, hors trafic) : '+String(Math.floor(end%1440/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0')+(end>=1440?' (+ '+Math.floor(end/1440)+' j)':'')))}
 if(s.driveAlert)summary.append(el('p','⚠ Conduite supérieure à 6 h.','trip-warning'));if(s.dayAlert)summary.append(el('p','⚠ Journée supérieure à 12 h.','trip-warning'));
 if(r.result.simplified)summary.append(el('p','Géométrie allégée pour le stockage ; distance d’origine conservée.'));
 r.result.segments.forEach((v,i)=>summary.append(el('p','Segment '+(i+1)+' : '+(v.distance_m/1000).toFixed(1)+' km · '+time(Math.ceil(v.duration_s/60)))));
 for(const ext of ['geojson','gpx','kml'])summary.append(action('Exporter '+ext.toUpperCase(),guard(()=>{const blob=new Blob([exportTrace(r,ext)],{type:'application/octet-stream'}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='itineraire-'+r.date+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)})));
 }
 function draw(){if(!live()||!r)return;if(pick!=='ab-start'&&pick!=='ab-end'){quickPoint=null;map?.preview(null);cancelQuick.hidden=true;}list.replaceChildren();editor.replaceChildren();
 const [routeLabel,routeSel]=selectField('Itinéraires enregistrés',[['','Brouillon'],...doc.routes.map(x=>[x.id,x.date.slice(5)+' · '+x.name+(x.result?' · '+(x.result.distance_m/1000).toFixed(1)+' km':'')])],doc.routes.some(x=>x.id===r.id)?r.id:'');
 routeSel.onchange=()=>{if(busy||!mayLeave()){routeSel.value=doc.routes.some(x=>x.id===r.id)?r.id:'';return}r=clone(doc.routes.find(x=>x.id===routeSel.value)||newRoute());resetTransient();dirty=false;draw()};
 list.append(routeLabel,action('Nouveau',guard(()=>{if(mayLeave()){r=newRoute();resetTransient();dirty=false;draw()}})),action('Dupliquer en variante',guard(()=>{r={...clone(r),id:crypto.randomUUID(),name:(r.name+' — variante').slice(0,120)};resetTransient();dirty=true;draw()})),action('Actualiser',guard(reload)));
 // Import collectif explicite : révision RPC identique à la sauvegarde individuelle.
 const bulk=el('details','','trip-import-panel');bulk.append(el('summary','Préremplir les trajets du voyage'));
 bulk.append(el('p','Importe le JSON privé fourni avec la version. Les trajets déjà présents, même modifiés, ne sont jamais remplacés.'));
 const [bl,bf]=field('Fichier de brouillons JSON','input',{type:'file',accept:'.json'}),bp=el('div','','trip-import-preview');bulk.append(bl,bp);let bundleSeq=0;
 bf.onchange=guard(async()=>{
  const seq=++bundleSeq,base=doc;bp.replaceChildren();const file=bf.files?.[0];if(!file)return;
  if(file.size>200000)throw Error('Fichier trop volumineux.');
  const incoming=readDraftBundle(await file.text());if(!live()||seq!==bundleSeq||doc!==base)return;
  const preview=mergeDrafts(doc,incoming);
  bp.append(el('p',preview.added.length+' nouveaux trajets · '+preview.skipped+' identifiants déjà présents (conservés).'));
  for(const x of preview.added){bp.append(el('p',x.date.slice(5)+' · '+x.name+(doc.routes.some(y=>y.date===x.date)?' — autre trajet présent ce jour':'')));}
  if(preview.added.length)bp.append(button('Importer les brouillons',guard(async()=>{
   if(doc!==base||!mayLeave()||!confirm('Enregistrer ces brouillons privés sans écraser les trajets existants ?'))return;
   lock(true);try{const data=await Auth.rpc('loulous_routes_save',{p_document:preview.document,p_revision:revision});if(!live())return;doc=normalize(data.document);revision=data.revision;r=clone(doc.routes.find(x=>x.id===preview.added[0].id)||doc.routes[0]);resetTransient();dirty=false;draw();say(preview.added.length+' brouillons importés.');}finally{lock(false)}
  })));
 });
 const pending=pendingUSARoutes(doc);
 if(pending.length)bulk.append(action('Calculer les '+pending.length+' trajets USA en attente',guard(async()=>{
  if(dirty)throw Error('Enregistre ou abandonne d’abord le brouillon ouvert.');
  if(!confirm('Envoyer les coordonnées des '+pending.length+' trajets privés à OpenRouteService ? Une pause de 3,3 s entre appels. Seuls les résultats complets seront proposés à l’enregistrement.'))return;
  lock(true);try{
   const {completed,failed}=await calculateBatch(pending,b=>Auth.routeCalculate(b),{alive:live,onProgress:(i,n,name)=>say('Calcul '+i+'/'+n+' · '+name)});
   if(!live())return;
   const report=completed.length+' trajet(s) calculé(s), '+failed.length+' en échec, '+(pending.length-completed.length-failed.length)+' non tentés.'+(failed.length?' '+failed.map(x=>x.name+' : '+x.message).join(' ; '):'');
   if(!completed.length||!confirm(report+' Enregistrer les résultats complets ?')){say(report+' Aucun résultat enregistré.');return;}
   const map=new Map(completed.map(x=>[x.id,x])),next=normalize({...doc,routes:doc.routes.map(x=>map.get(x.id)||x)});
   const data=await Auth.rpc('loulous_routes_save',{p_document:next,p_revision:revision});if(!live())return;doc=normalize(data.document);revision=data.revision;r=clone(doc.routes.find(x=>x.id===r.id)||doc.routes[0]);resetTransient();dirty=false;draw();say(report+' Résultats complets enregistrés.');
  }finally{lock(false)}
 })));
 list.append(bulk);
 function input(label,key,type='text',opts={}){const [l,c]=field(label,'input',{type,value:r[key],...opts});c.oninput=()=>{r[key]=type==='number'?Number(c.value):c.value;setDirty()};editor.append(l);return c}
 input('Nom','name','text',{maxLength:120});const [dl,ds]=selectField('Journée',DAYS.map(x=>[x,dateLabel(x)]),r.date);ds.onchange=()=>{r.date=ds.value;setDirty()};editor.append(dl);
 const [ml,ms]=selectField('Transport',Object.entries(MODES),r.mode);ms.onchange=()=>{r.mode=ms.value;r.avoid=[];resetTransient();setDirty(true);draw()};editor.append(ml);
 const [pl,ps]=selectField('Calcul routier',[['fastest','Le plus rapide'],['shortest','Le plus court']],r.preference);ps.onchange=()=>{r.preference=ps.value;setDirty(true)};editor.append(pl);pl.hidden=!['car','walk'].includes(r.mode);
 if(r.mode==='car')for(const [v,t] of [['highways','Éviter autoroutes'],['tollways','Éviter péages'],['ferries','Éviter ferries']]){const [l,c]=field(t,'input',{type:'checkbox',checked:r.avoid.includes(v)});c.onchange=()=>{r.avoid=c.checked?[...r.avoid,v]:r.avoid.filter(x=>x!==v);setDirty(true)};editor.append(l)}
 input('Départ (heure locale)','departure','time');input('Visites (minutes)','visit_min','number',{min:0,max:1440});input('Repas et pauses (minutes)','break_min','number',{min:0,max:1440});
 const sourceRoute=r;
 mapsImporter(editor,{r,plan,live:()=>live()&&!busy&&r===sourceRoute,say,
  applyStops:(stops,mode)=>{resetTransient();r.stops=stops;if(mode&&mode!==r.mode){r.mode=mode;r.avoid=[];}setDirty(true);draw();say('Étapes importées. Calcule le trajet ou importe un tracé autorisé.');},
  applyTrace:x=>{resetTransient();r.stops=[x.coordinates[0],x.coordinates.at(-1)].map((p,i)=>({name:i?'Arrivée importée':'Départ importé',longitude:p[0],latitude:p[1]}));r.result=x;setDirty();draw();say('Trace importée. Durée inconnue ; enregistre pour la conserver.');}
 });
 editor.append(el('h3','Étapes ordonnées'));
 function addStop(s){if(r.stops.length>=15)throw Error('15 étapes maximum.');r.stops.push(s);setDirty(true);draw()}
 const nearby=el('details','','trip-import-panel');nearby.append(el('summary','Préparer les arrêts en chemin (stations, pauses, visites)'));
 const [rl,rc]=selectField('Rayon autour du trajet',[['5','5 km'],['10','10 km'],['20','20 km'],['50','50 km']],'20');
 const practical=new Set(['station_service','parking','toilettes','supermarche','fast_food','restaurant','pratique','sante','gare','hebergement']);
 const [fl,fc]=selectField('Type d’arrêt',[['all','Tous les lieux'],['practical','Arrêts pratiques'],['station_service','Stations-service'],['parking','Parkings'],['tourist','Découvertes touristiques']],'all');
 const nearList=el('div','','trip-nearby-list');nearby.append(rl,fl,nearList);
 if(r.stops.length){const [sl,sc]=selectField('Rechercher près d’une étape',r.stops.map((s,i)=>[String(i),s.name]),'0');nearby.append(sl,action('Chercher des stations-service dans Google Maps',guard(()=>{const s=r.stops[Number(sc.value)];if(!s||!confirm('Ouvrir Google Maps et lui transmettre les coordonnées de cette étape ?'))return;const q=new URLSearchParams({api:'1',query:'gas station near '+s.latitude+','+s.longitude});window.open('https://www.google.com/maps/search/?'+q,'_blank','noopener,noreferrer')})));}
 function refreshNearby(){nearList.replaceChildren();
  if(r.stops.length<2){nearList.append(el('p','Ajoute d’abord le départ et l’arrivée.'));return;}
  const actual=r.result&&r.result.source!=='direct',line=actual?r.result.coordinates:r.stops.map(s=>routeCoord(s,r.mode));
  nearList.append(el('p',actual?'Distance à vol d’oiseau du tracé enregistré, pas un temps de détour.':'Liaison indicative entre les étapes : calcule ou importe le trajet pour obtenir des suggestions plus pertinentes.'));
  const places=[...(plan?.places||[]),...guideRecords(plan?.places||[])].filter(p=>!r.stops.some(s=>s.name===p.name));
  const found=nearbyPlaces(places,line,Number(rc.value)).filter(({p})=>fc.value==='all'||fc.value==='practical'&&practical.has(p.category)||fc.value==='tourist'&&!practical.has(p.category)||fc.value===p.category);
  nearList.append(el('p',found.length+' lieu(x) du guide et du carnet. Pas de recherche en direct de stations-service.'));
  for(const {p,km} of found.slice(0,40)){const row=el('div','','trip-nearby-item');row.append(el('strong',p.name),el('small',p.city+' · '+km.toFixed(1)+' km du tracé'),action('Insérer avant l’arrivée',guard(()=>{if(r.stops.length>=15)throw Error('15 étapes maximum.');if(!confirm('Ajouter cet arrêt avant l’arrivée ? Le tracé courant devra être recalculé.'))return;r.stops.splice(r.stops.length-1,0,{name:p.name,latitude:p.latitude,longitude:p.longitude});resetTransient();setDirty(true);draw();say('Arrêt ajouté. Ajuste son ordre puis recalcule le trajet.')})));nearList.append(row);}
  if(found.length>40)nearList.append(el('p','40 premiers résultats ; réduis le rayon ou choisis un type.'));
  if(!found.length)nearList.append(el('p','Aucun lieu enregistré correspondant. Ajoute une station ou un parking dans le carnet, puis actualise.'));
 }
 rc.onchange=fc.onchange=refreshNearby;refreshNearby();editor.append(nearby);
 r.stops.forEach((s,i)=>{const row=el('div','','trip-stop');row.append(el('strong',(i+1)+'. '+s.name),el('small',s.latitude.toFixed(5)+', '+s.longitude.toFixed(5)));for(const [label,d] of [['↑',-1],['↓',1]]){const b=action(label,guard(()=>{const j=i+d;if(j<0||j>=r.stops.length)return;[r.stops[i],r.stops[j]]=[r.stops[j],r.stops[i]];setDirty(true);draw()}));b.disabled=i+d<0||i+d>=r.stops.length;row.append(b)}row.append(action('Retirer',guard(()=>{r.stops.splice(i,1);proposals.delete(s);if(pick===s)pick=false;setDirty(true);draw()})));if(r.mode==='car')drawAccess(row,s,i);editor.append(row)});
 if(r.mode==='car'&&r.stops.length)editor.append(action('Rechercher les accès routiers',guard(async()=>{
  if(!confirm('Rechercher les routes proches des lieux sans transmettre leurs noms ? Aucun lieu ne sera déplacé.'))return;
  lock(true);say('Recherche des voies dans un rayon de 350 m…');
  try{const data=await Auth.routeCalculate({action:'snap',coordinates:r.stops.map(coord),mode:'car'});if(!live())return;const found=normalizeProposals(r.stops,data.proposals);proposals.clear();r.stops.forEach((s,i)=>proposals.set(s,found[i]));draw();say(found.filter(Boolean).length+' proposition(s) à valider · '+found.filter(x=>x===null).length+' lieu(x) sans voie accessible trouvée.');}finally{lock(false)}
 })));
 function drawAccess(row,s,i){
  const block=el('details','','trip-access-details');block.append(el('summary',s.access?'Accès routier confirmé':'Point d’accès routier (facultatif)'));block.open=proposals.has(s)||pick===s;
  if(s.access){block.append(el('p',(s.access.label||'Accès confirmé')+' · '+Math.round(distance(coord(s),coord(s.access)))+' m à vol d’oiseau du lieu.'),action('Retirer l’accès',guard(()=>{delete s.access;setDirty(true);draw()})));}
  if(proposals.has(s)){const candidate=proposals.get(s);if(candidate){block.append(el('p','Proposition : '+(candidate.label||'voie proche')+' · '+candidate.distance_m+' m à vol d’oiseau. Vérifier la circulation, le stationnement et les accès privés.'),action('Accepter cette proposition',guard(()=>{s.access=accessData(coord(candidate),'snap',candidate.label);proposals.delete(s);setDirty(true);draw()})),action('Refuser cette proposition',guard(()=>{proposals.delete(s);draw()})))}else block.append(el('p','Aucune voie trouvée à 350 m. Choisir un parking, saisir des coordonnées ou placer un accès sur la carte.','trip-warning'))}
  const [la,aa]=field('Latitude de l’accès','input',{type:'number',step:'any',value:s.access?.latitude??''}),[lo,oo]=field('Longitude de l’accès','input',{type:'number',step:'any',value:s.access?.longitude??''});
  block.append(la,lo,action('Confirmer les coordonnées d’accès',guard(()=>{const p=[oo.value===''?NaN:Number(oo.value),aa.value===''?NaN:Number(aa.value)];s.access=accessData(p,'manual','Accès manuel');proposals.delete(s);setDirty(true);draw()})),action(pick===s?'Annuler le choix d’accès':'Placer l’accès sur la carte',guard(()=>{if(pick==='ab-start'||pick==='ab-end')resetTransient();pick=pick===s?false:s;draw();say(pick?'Clique sur une voie ou un parking accessible.':'Placement annulé.')})));
  const parks=plan?.places.filter(p=>p.category==='parking'&&point(coord(p)))||[];
  if(parks.length){const [l,c]=selectField('Parking du carnet',[['','Choisir…'],...parks.map(p=>[p.id,p.name])],'');block.append(l,action('Utiliser ce parking',guard(()=>{const p=parks.find(x=>x.id===c.value);if(!p)throw Error('Choisis un parking.');s.access=accessData(coord(p),'parking',p.name);proposals.delete(s);setDirty(true);draw()})))}
  if(s.access)block.append(action('Calculer la marche vers le lieu',guard(async()=>{if(distance(coord(s),coord(s.access))<2)throw Error('Accès et lieu sont trop proches pour calculer un trajet.');if(!confirm('Envoyer les coordonnées de l’accès et du lieu au fournisseur pour calculer la marche ?'))return;lock(true);say('Calcul de l’accès à pied…');try{const data=await Auth.routeCalculate({coordinates:[coord(s.access),coord(s)],mode:'walk',preference:'fastest',avoid:[],alternatives:false});if(!live())return;const result=data.routes?.[0];normalize({schema_version:1,routes:[{...r,result}]});walkPreview={name:s.name,result};draw();say('Marche calculée. Le trajet routier enregistré reste inchangé.')}catch(e){if(e.code==='ORS_POINT_NOT_FOUND')throw Error('Marche impossible : l’accès ou le lieu n’est pas raccordé à un chemin praticable.');throw e}finally{lock(false)}})));
  row.append(block);
 }
 if(plan){const gps=plan.places.filter(p=>point(coord(p)));const [l,c]=selectField('Lieu du carnet',[['','Choisir…'],...gps.map(p=>[p.id,p.name])],'');editor.append(l,action('Ajouter le lieu',guard(()=>{const p=gps.find(x=>x.id===c.value);if(!p)throw Error('Choisis un lieu géolocalisé.');addStop({name:p.name,longitude:p.longitude,latitude:p.latitude})})),action('Reprendre les visites de la journée',guard(()=>{const result=fromDay(plan,r.date);if(result.stops.length>15)throw Error('Plus de 15 lieux : sélectionne une partie de la journée.');if(!result.stops.length)throw Error('Aucun lieu géolocalisé ce jour.');if(r.stops.length&&!confirm('Remplacer les étapes de ce brouillon ?'))return;r.stops=result.stops;resetTransient();r.visit_min=Math.min(1440,result.visit_min);setDirty(true);draw();say(result.missing+' activité(s) sans coordonnées ignorée(s). Durées du planning reprises : ajuste les visites et pauses pour éviter les doubles comptes.')})))}
 const [nl,n]=field('Nom du point','input',{maxLength:120}),[ll,lat]=field('Latitude','input',{type:'number',step:'any'}),[ol,lon]=field('Longitude','input',{type:'number',step:'any'});editor.append(nl,ll,ol,action('Ajouter les coordonnées',guard(()=>{const s={name:n.value.trim()||'Étape '+(r.stops.length+1),latitude:lat.value===''?NaN:Number(lat.value),longitude:lon.value===''?NaN:Number(lon.value)};if(!point(coord(s)))throw Error('Coordonnées invalides.');addStop(s)})),action(pick==='new'?'Annuler le placement':'Ajouter par clic sur la carte',guard(()=>{if(pick==='ab-start'||pick==='ab-end')resetTransient();pick=pick==='new'?false:'new';draw()})));
 const [al,alt]=field('Demander des alternatives (2 points, trajet court)','input',{type:'checkbox'});if(r.mode==='car'){alt.disabled=r.stops.length!==2;editor.append(al);}
 if(['car','walk'].includes(r.mode))editor.append(button('Calculer le trajet',guard(async()=>{normalize({schema_version:1,routes:[r]});if(r.stops.length<2)throw Error('Deux étapes au minimum.');if(r.mode==='car'&&alt.checked&&r.stops.length!==2)throw Error('Alternatives : deux points uniquement.');if(!confirm('Envoyer uniquement les coordonnées et options de trajet à OpenRouteService ?'))return;lock(true);say('Calcul en cours…');try{const data=await Auth.routeCalculate({coordinates:r.stops.map(s=>routeCoord(s,r.mode)),mode:r.mode,preference:r.preference,avoid:r.avoid,alternatives:r.mode==='car'&&alt.checked});if(!live())return;const candidates=data.routes;if(!Array.isArray(candidates)||!candidates.length)throw Error('Aucune proposition.');const chosen=candidates.length===1?0:Number(prompt(candidates.map((x,i)=>i+1+' : '+(x.distance_m/1000).toFixed(1)+' km · '+time(Math.ceil(x.duration_s/60))).join('\n')+'\nNuméro à appliquer (Annuler pour conserver le tracé)','1'))-1;if(!Number.isInteger(chosen)||!candidates[chosen]){say('Calcul non appliqué.');return}const trial={...r,result:candidates[chosen]};normalize({schema_version:1,routes:[trial]});r=trial;dirty=true;draw();say('Proposition appliquée au brouillon. Enregistre pour la conserver.')}finally{lock(false)}})));
 if(['car','walk'].includes(r.mode))editor.append(action('Calculer par tronçons (longue distance)',guard(async()=>{
  normalize({schema_version:1,routes:[r]});if(r.stops.length<3)throw Error('Ajoute au moins une étape intermédiaire réelle pour diviser le trajet.');
  if(!confirm('Calculer chaque tronçon via OpenRouteService ? Un appel par paire d’étapes, avec une pause entre les appels.'))return;
  lock(true);try{
   const x=await calculateByLegs({coordinates:r.stops.map(s=>routeCoord(s,r.mode)),mode:r.mode,preference:r.preference,avoid:r.avoid},b=>Auth.routeCalculate(b),{alive:live,onProgress:(i,n)=>say('Calcul du tronçon '+i+'/'+n+'…')});
   if(!live())return;const trial={...r,result:x};normalize({schema_version:1,routes:[trial]});r=trial;dirty=true;draw();say('Tous les tronçons calculés. Enregistre pour les conserver.');
  }catch(e){if(live())say(e.message+' Vérifie les accès de ce tronçon ou ajoute un arrêt intermédiaire.');}finally{lock(false)}
 })));
 editor.append(action('Tracer en ligne droite (indicatif)',guard(()=>{if(r.stops.length<2)throw Error('Deux étapes au minimum.');r.result=resultFromLine(r.stops.map(coord),'direct');setDirty();draw()})));
 const nav=guard(()=>{if(r.stops.length<2)throw Error('Deux étapes requises.');if(r.stops.length>11)throw Error('Google Maps accepte au plus 9 étapes intermédiaires dans ce lien : divise le trajet.');if(!confirm('Transmettre les coordonnées à Google Maps ?'))return;const q=new URLSearchParams({api:'1',origin:routeCoord(r.stops[0],r.mode).reverse().join(','),destination:routeCoord(r.stops.at(-1),r.mode).reverse().join(','),travelmode:r.mode==='walk'?'walking':'driving'});if(r.stops.length>2)q.set('waypoints',r.stops.slice(1,-1).map(s=>routeCoord(s,r.mode).reverse().join(',')).join('|'));window.open('https://www.google.com/maps/dir/?'+q,'_blank','noopener,noreferrer')});
 if(['car','walk'].includes(r.mode))editor.append(action('Ouvrir les étapes dans Google Maps',nav));
 if(r.mode==='car')editor.append(action('Ouvrir l’arrivée dans Waze',guard(()=>{if(!r.stops.length)throw Error('Aucune arrivée.');if(confirm('Transmettre les coordonnées de l’arrivée à Waze ?'))window.open('https://waze.com/ul?ll='+encodeURIComponent(routeCoord(r.stops.at(-1),r.mode).reverse().join(','))+'&navigate=yes','_blank','noopener,noreferrer')})));
 editor.append(button('Enregistrer',guard(()=>commit())),action('Supprimer',guard(()=>{if(doc.routes.some(x=>x.id===r.id)&&confirm('Supprimer définitivement cet itinéraire ?'))return commit(true)})));
 updateMap();drawSummary();
 }
 try{await reload()}catch(e){say(error(e));return}
 try{map=await makeTripMap(mapEl,(lon,lat)=>{if(!live()||!pick||busy)return;const p=[Number((((lon+180)%360+360)%360-180).toFixed(6)),Number(lat.toFixed(6))];if(!point(p))return;const target=pick;if(target==='ab-start'){quickPoint=p;pick='ab-end';map?.preview(p);quickInfo.textContent='A placé. Clique maintenant sur B (arrivée).';return;}if(target==='ab-end'){if(!quickPoint||distance(quickPoint,p)<2){say('Choisis une arrivée distincte du départ.');return;}const a=quickPoint;resetTransient();r.stops=[{name:'Départ A',longitude:a[0],latitude:a[1]},{name:'Arrivée B',longitude:p[0],latitude:p[1]}];setDirty(true);draw();quickInfo.textContent='A et B placés. Déplace un repère pour ajuster, puis calcule le trajet.';return;}pick=false;if(target==='new'){if(r.stops.length>=15){say('15 étapes maximum.');draw();return}r.stops.push({name:'Étape '+(r.stops.length+1),longitude:p[0],latitude:p[1]})}else if(r.stops.includes(target)&&r.mode==='car'){if(!confirm('Confirmer ce point d’accès ? Le lieu d’origine reste inchangé.')){draw();return}target.access=accessData(p,'manual','Accès placé sur la carte');proposals.delete(target)}else return;setDirty(true);draw()},live,visual.prefs(),()=>say('Certaines tuiles sont indisponibles. Change le fond vers Liberty ou réessaie.'),(i,p)=>{
  if(!live()||busy||pick||!r?.stops[i]||!point(p))return false;
  if((r.result||r.stops[i].access)&&!confirm('Déplacer ce lieu ? Le tracé calculé et son accès routier seront invalidés.'))return false;
  const s=r.stops[i];proposals.delete(s);delete s.access;s.longitude=Number(p[0].toFixed(6));s.latitude=Number(p[1].toFixed(6));setDirty(true);draw();say('Point déplacé. Recalcule le trajet avant de l’enregistrer comme tracé.');return true;
 });if(!live()){map?.remove();return}updateMap();visual.sync()}catch{if(live())mapEl.textContent='Carte indisponible. Les coordonnées manuelles restent utilisables.'}
}
