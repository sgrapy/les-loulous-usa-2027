import {Auth} from '../../services/auth.js?v=0.8.25';
import {create} from '../../utils/dom.js?v=0.8.25';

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
   note.textContent=shared?'Lieu précis partagé avec les membres ayant accès à cette photo.':'Seule la ville publiée est visible si elle est reconnue.';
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
