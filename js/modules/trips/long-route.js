import {simplify,point,distance} from './model.js?v=0.6.12';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function calculateByLegs({coordinates,mode,preference,avoid},call,{onProgress=()=>{},alive=()=>true,pause=wait}={}){
 if(!Array.isArray(coordinates)||coordinates.length<2||coordinates.length>15||!coordinates.every(point))throw Error('2 à 15 étapes valides nécessaires.');
 const lines=[],segments=[];let totalDistance=0,totalDuration=0,alreadySimplified=false;
 for(let i=1;i<coordinates.length;i++){
  if(!alive())throw Error('Calcul annulé.');
  onProgress(i,coordinates.length-1);
  try{
   const data=await call({coordinates:coordinates.slice(i-1,i+1),mode,preference,avoid,alternatives:false});
   if(!alive())throw Error('Calcul annulé.');
   const x=data.routes?.[0];
   if(x?.source!=='ors'||!Array.isArray(x.coordinates)||x.coordinates.length<2||!x.coordinates.every(point)||!Number.isFinite(x.distance_m)||x.distance_m<0||!Number.isFinite(x.duration_s)||x.duration_s<0)throw Error('Réponse de tronçon invalide.');
   if(lines.length&&distance(lines.at(-1),x.coordinates[0])>100)throw Error('Tronçons discontinus : vérifier le point intermédiaire.');
   // Les jointures ORS sont normalement identiques. Une différence minime reste explicitement matérialisée par la géométrie.
   lines.push(...(lines.length&&distance(lines.at(-1),x.coordinates[0])<0.01?x.coordinates.slice(1):x.coordinates));
   totalDistance+=x.distance_m;totalDuration+=x.duration_s;segments.push({distance_m:x.distance_m,duration_s:x.duration_s});alreadySimplified||=!!x.simplified;
  }catch(e){const err=Error('Tronçon '+i+'/'+(coordinates.length-1)+' non calculé : '+(e.message||'erreur')+'. Aucun résultat partiel appliqué.');err.code=e.code;err.leg=i;if(Array.isArray(e.points))err.points=e.points.map(p=>p+i-1);throw err;}
  if(i<coordinates.length-1)await pause(3300);
 }
 return {source:'ors',coordinates:simplify(lines),distance_m:totalDistance,duration_s:totalDuration,segments,simplified:alreadySimplified||lines.length>3000};
}
