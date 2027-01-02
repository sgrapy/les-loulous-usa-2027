import {Auth} from '../../services/auth.js?v=0.9.11';
import {create} from '../../utils/dom.js?v=0.9.11';

export function pinChoice(){
 const box=create('section','media-panel'),note=create('p'),action=create('button','btn outline');
 action.type='button';note.role='status';
 box.append(create('h3','','Localisation en mode visiteur'),note,action);
 let seq=0;
 async function select(id,r){
  const stamp=++seq;
  action.hidden=true;
  note.textContent='Valide une position pour pouvoir la partager.';
  if(!r.saved)return;
  note.textContent='Vérification du partage…';
  try{
   const shared=await Auth.rpc('loulous_pin_choice',{p_id:id});
   if(stamp!==seq)return;
   note.textContent=shared?'Lieu précis partagé avec les membres ayant accès à cette photo.':'Les visiteurs voient le centre de la ville reconnue. Pour un lieu hors du catalogue, autorise la position précise si tu veux afficher le repère. La photo doit également être partagée.';
   action.textContent=shared?'Retirer la position précise':'Autoriser la position précise';
   action.hidden=false;action.disabled=false;
   action.onclick=async()=>{
    if(!shared&&!confirm('Partager le point enregistré ('+r.lat+', '+r.lon+') avec tous les membres autorisés à voir cette photo, dans les publications actuelles et futures ? Évite les lieux privés et hébergements.'))return;
    action.disabled=true;
    try{
     await Auth.rpc('loulous_pin_choice',{p_id:id,p_share:!shared,p_lat:r.lat,p_lon:r.lon});
     if(stamp===seq)select(id,r);
    }catch{if(stamp===seq){note.textContent='Modification non confirmée. Rouvre la fiche et vérifie la position.';action.hidden=true}}
   };
  }catch{if(stamp===seq)note.textContent='État du partage indisponible. Vérifie la connexion et la migration SQL.'}
 }
 return {box,select};
}

// Per-photographer controls. Publishing rights remain independent.
export function pinSettings(onChange=()=>{}){
 const box=create('details','media-panel'),summary=create('summary','','Partage GPS de mes photos'),note=create('p'),controls=create('div','media-controls');
 note.setAttribute('role','status');box.append(summary,create('p','','Les visiteurs autorisés voient les photos publiées et autorisées. Tu peux autoriser leurs positions précises en une fois, y compris hors des villes du voyage. Vérifie les photos prises dans des lieux privés.'),note,controls);
 const actions=[['all_on','Autoriser mes photos actuelles','Partager les coordonnées GPS précises de toutes mes photos actuellement localisées, quand elles sont visibles par un visiteur ? Cette autorisation concerne aussi les futures publications de ces photos.'],['all_off','Retirer toutes mes positions précises','Retirer les positions précises de mes photos et désactiver le partage automatique ? Les villes reconnues peuvent rester visibles.'],['future_on','Activer pour les prochaines photos','Autoriser la position précise des prochaines photos localisées, lorsqu’elles seront partagées ? Tu pourras retirer cet accord photo par photo.'],['future_off','Désactiver pour les prochaines photos',null]];
 const buttons=actions.map(([key,label,question])=>{const b=create('button','btn outline',label);b.type='button';b.onclick=()=>{if(!question||confirm(question))run(key)};controls.append(b);return b;});
 let busy=false;
 async function run(key='status'){
  if(busy)return;busy=true;buttons.forEach(b=>b.disabled=true);note.textContent='Vérification…';
  try{const x=await Auth.rpc('loulous_photo_pin_settings',{p_action:key});note.textContent=x.exact+' / '+x.total+' photos avec position précise autorisée · prochaines photos : '+(x.future?'automatique':'accord individuel');if(key!=='status')onChange();}
  catch{note.textContent='Modification non confirmée. Vérifie la connexion et la migration v0.9.11.';}
  finally{busy=false;buttons.forEach(b=>b.disabled=false);}
 }
 box.addEventListener('toggle',()=>{if(box.open)run();});return box;
}
