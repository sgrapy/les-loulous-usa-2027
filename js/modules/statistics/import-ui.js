import {Auth} from '../../services/auth.js?v=0.8.11';
import {profile} from '../../core/session.js?v=0.8.11';
import {create} from '../../utils/dom.js?v=0.8.11';
import {field,selectField,button} from '../../components/account-ui.js?v=0.8.11';
import {DAYS,dateNow} from '../preparation/model.js?v=0.8.11';
import {MODES} from '../trips/model.js?v=0.8.11';
import {importGPX} from '../gps/formats.js?v=0.8.11';
import {hasVault,openVault} from '../gps/vault.js?v=0.8.11';
import {CATEGORIES,FIELDS,can,sourceError} from './daily-model.js?v=0.8.11';
import {parseJSON,parseCSV,trackCandidate,odometerCandidates,preview,merged,sourceLabel} from './import-model.js?v=0.8.11';
export function renderImports(root,access,rows,live,refresh){
 if(!Object.keys(FIELDS).some(c=>can(access,c,'read')&&(can(access,c,'create')||can(access,c,'update'))))return;
 const uid=profile.id,section=create('details','account-panel stats-import'),summary=create('summary','','Importer ou rapprocher les sources');
 section.append(summary,create('p','hint','Prévisualise chaque valeur. Une valeur déjà existante n’est jamais remplacée sans sélection. Les imports restent en brouillon jusqu’à validation dans Relevés quotidiens.'));
 const options=[['json','JSON normalisé'],['csv','CSV normalisé'],['watch-json','Montre — JSON normalisé'],['watch-csv','Montre — CSV normalisé']];
 if(can(access,'gps','read'))options.push(['gpx','Trace GPX'],['gps','Brouillon GPS chiffré de cet appareil']);
 if(can(access,'vehicle','read')&&can(access,'general','read'))options.push(['odometer','Compteur kilométrique validé']);
 const [lf,format]=selectField('Source',options,'json'),[ll,file]=field('Fichier','input',{type:'file',accept:'.json,.csv,.gpx'}),[lt,paste]=field('Ou coller le contenu JSON / CSV','textarea',{rows:4}),[ld,date]=selectField('Journée de la trace',DAYS.map(d=>[d,d.slice(8)+' juillet']),DAYS.includes(dateNow())?dateNow():DAYS[1]),[lm,transport]=selectField('Transport de la trace GPX',Object.entries(MODES),'car'),[lp,phrase]=field('Phrase secrète du brouillon','input',{type:'password',autocomplete:'off'});
 const controls=create('div','statistics-controls');controls.append(lf,ll,ld,lm,lp);section.append(controls,lt);
 const msg=create('p','form-message');msg.setAttribute('role','status');const results=create('div','stats-import-results');let busy=false,stamp=0,consumed=false;
 const load=button('Prévisualiser',async()=>{
  if(busy||consumed||!live())return;busy=true;load.disabled=true;format.disabled=true;const run=++stamp;results.replaceChildren();msg.textContent='Préparation…';const chosen=format.value;
  try{
   let entries;
   if(chosen==='gps'){
    if(!hasVault(uid))throw Error('Aucun brouillon GPS chiffré sur cet appareil.');
    const opened=await openVault(uid,phrase.value);if(!live()||run!==stamp)return;if(!opened.track)throw Error('Brouillon vide.');entries=[trackCandidate(opened.track,opened.track.date,'gps')];
   }else if(chosen==='odometer'){entries=odometerCandidates(rows);if(!entries.length)throw Error('Aucun relevé véhicule validé avec deux compteurs cohérents.');}
   else{
    const f=file.files?.[0];if(f&&f.size>2000000)throw Error('2 Mo maximum.');const content=f?await f.text():paste.value;
    if(!content)throw Error('Choisis un fichier ou colle son contenu.');
    if(chosen==='gpx')entries=[trackCandidate(importGPX(content,transport.value,date.value),date.value,'gpx')];
    else entries=chosen.endsWith('json')?parseJSON(content,chosen.startsWith('watch')?'watch':'json'):parseCSV(content,chosen.startsWith('watch')?'watch':'csv');
   }
   if(!live()||run!==stamp)return;
   const reviews=preview(entries,rows,access),selected=new Map();
   for(const e of reviews){
    const card=create('div','stats-history-entry');card.append(create('h4','',e.date+' · '+CATEGORIES[e.category]));
    if(!e.permitted){card.append(create('p','hint','Droits insuffisants pour importer ce relevé.'));results.append(card);continue}
    const set=new Set();selected.set(e,set);
    for(const f of e.fields){const label=FIELDS[e.category].find(x=>x[0]===f.key)?.[1]||f.key;
     const [l,c]=field(label+' : '+(f.previous===undefined?'—':f.previous)+' → '+f.value+' · '+sourceLabel(f.source)+(f.status==='same'?' · identique':f.status==='conflict'?' · conflit, remplacement facultatif':''),'input',{type:'checkbox',checked:f.status==='new',disabled:f.status==='same'});
     if(c.checked)set.add(f.key);c.onchange=()=>{if(c.checked)set.add(f.key);else set.delete(f.key)};card.append(l);
    }results.append(card);
   }
   results.append(button('Importer les valeurs sélectionnées',async()=>{
    if(busy||consumed||!live())return;
    let payloads;try{payloads=[...selected].map(([e,set])=>merged(e,set)).filter(Boolean);}catch(e){msg.textContent=e.message;return}
    if(!payloads.length){msg.textContent='Aucune nouvelle valeur sélectionnée.';return}
    if(!confirm('Enregistrer '+payloads.length+' relevé(s) en brouillon ? Les données sélectionnées seront envoyées au serveur, sans fichier ni coordonnées GPS.'))return;
    busy=true;consumed=true;load.disabled=true;format.disabled=true;for(const c of results.querySelectorAll?.('input,button')||[])c.disabled=true;
    const output=create('div','stats-history-entry');results.append(output);let ok=0,failed=0;
    for(const body of payloads){if(!live())return;try{await Auth.rpc('loulous_stats_write_v072',body);ok++;if(live())output.append(create('p','',body.p_day+' · '+CATEGORIES[body.p_category]+' : enregistré.'))}catch(e){failed++;if(live())output.append(create('p','hint',body.p_day+' · '+CATEGORIES[body.p_category]+' : '+sourceError(e)))}}
    if(live()){msg.textContent=ok+' relevé(s) enregistrés, '+failed+' refusés. Actualise avant une nouvelle importation.';results.append(button('Actualiser les relevés',()=>refresh('Import terminé : vérifie et valide les brouillons.'),'btn outline'))}busy=false;
   }));
   msg.textContent='Aperçu prêt · '+reviews.length+' relevé(s). Les valeurs identiques sont ignorées ; les conflits sont décochés.';
  }catch(e){if(live()&&run===stamp)msg.textContent=e.message||'Import invalide.'}
  finally{phrase.value='';busy=false;if(live()&&!consumed){load.disabled=false;format.disabled=false}}
 });
 section.append(load,msg,results);
 const update=()=>{stamp++;results.replaceChildren();msg.textContent='';const v=format.value;ll.hidden=['gps','odometer'].includes(v);lt.hidden=ll.hidden||v==='gpx';ld.hidden=v!=='gpx';lm.hidden=v!=='gpx';lp.hidden=v!=='gps';file.value='';paste.value='';phrase.value='';};
 format.onchange=()=>{if(!busy&&!consumed)update()};update();root.append(section);
 section.append(create('p','hint','Formats : JSON schema_version 1 / entries avec date, category, values ; CSV date,category,metric,value. Montre : convertir le fichier exporté vers ces formats (pas de connexion directe à un compte). GPX : une trace par journée, 5 000 points maximum, aucun découpage automatique à minuit. Les distances GPS sont des estimations issues des points. Vérifie que la trace entière appartient à la journée choisie ; les durées couvrent les segments horodatés, pas nécessairement le déplacement complet.'));
}
