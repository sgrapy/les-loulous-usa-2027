import {create} from '../../utils/dom.js?v=0.6.12';
import {field,selectField,button} from '../../components/account-ui.js?v=0.6.12';
import {parseMapsURL,localCandidates} from './maps-import.js?v=0.6.12';
import {parseTraceChoices} from './formats.js?v=0.6.12';
import {readKMZ} from './kmz.js?v=0.6.12';
import {point,coord} from './model.js?v=0.6.12';
const el=(tag,t,cls='')=>create(tag,cls,t);
export function mapsImporter(editor,{r,plan,live,applyStops,applyTrace,say}){
 const block=el('details','','trip-import-panel');block.append(el('summary','Importer depuis Google Maps / My Maps'));
 block.append(el('p','Lien Maps : récupère les étapes, pas la géométrie routière. Les adresses de ton carnet peuvent être reconnues ; vérifie les coordonnées avant calcul.'));
 const [label,input]=field('Lien complet Google Maps','textarea',{rows:3,maxLength:12000,placeholder:'https://www.google.com/maps/dir/…'});
 const preview=el('div','','trip-import-preview');block.append(label,button('Lire le lien',()=>{
  try{
   const data=parseMapsURL(input.value);preview.replaceChildren();
   const entries=data.stops.map((s,i)=>{
    const row=el('div','','trip-import-stop');row.append(el('strong',(i+1)+'. '+s.name));
    const matches=localCandidates(s.name,plan?.places);
    const [latL,lat]=field('Latitude importée','input',{type:'number',step:'any',value:s.coordinates?.[1]??''}),[lonL,lon]=field('Longitude importée','input',{type:'number',step:'any',value:s.coordinates?.[0]??''});
    if(!s.coordinates&&matches.length===1){lat.value=matches[0].latitude;lon.value=matches[0].longitude;row.append(el('small','Correspondance du carnet à vérifier : '+matches[0].name));}
    if(!s.coordinates){
     const choices=(plan?.places||[]).filter(p=>point(coord(p)));const [l,c]=selectField('Associer un lieu du carnet',[['','Choisir…'],...choices.map(p=>[p.id,p.name+' — '+(p.city||'')])],'');
     c.onchange=()=>{const p=choices.find(x=>x.id===c.value);if(p){lat.value=p.latitude;lon.value=p.longitude;}};row.append(l);
     if(matches.length>1)row.append(el('small','Plusieurs correspondances : choisis le lieu précis.'));
    }
    row.append(latL,lonL);preview.append(row);return {s,lat,lon};
   });
   preview.append(button('Appliquer les étapes au brouillon',()=>{
    try{
     if(!live())return;const stops=entries.map(({s,lat,lon})=>{const p=[lon.value===''?NaN:Number(lon.value),lat.value===''?NaN:Number(lat.value)];if(!point(p))throw Error('Complète les coordonnées de '+s.name+'.');return {name:s.name.slice(0,120),longitude:p[0],latitude:p[1]}});
     if(!confirm('Remplacer les étapes du brouillon ? Le tracé précédent sera retiré.'))return;applyStops(stops,data.mode);
    }catch(e){say(e.message);}
   }));
   say('Lien lu : '+entries.length+' étapes. Vérifie les coordonnées avant application.');
  }catch(e){preview.replaceChildren();say(e.message);}
 },'btn outline'),preview);
 block.append(el('h3','Importer une trace exportée'),el('p','My Maps : menu de la carte → Exporter au format KML/KMZ. Sélectionne un tracé réellement présent dans le fichier. Distance de géométrie estimée, durée inconnue.'));
 const [fl,f]=field('Fichier GPX, KML, KMZ ou GeoJSON','input',{type:'file',accept:'.gpx,.kml,.kmz,.geojson,.json'});const tracePreview=el('div','','trip-import-preview');let seq=0;
 f.onchange=async()=>{
  const id=++seq;tracePreview.replaceChildren();const file=f.files?.[0];if(!file)return;
  try{
   if(file.size>2000000)throw Error('2 Mo maximum.');
   const content=/\.kmz$/i.test(file.name)?await readKMZ(await file.arrayBuffer()):await file.text();
   if(!live()||id!==seq)return;
   const choices=parseTraceChoices(file.name,content),[l,c]=selectField('Tracé à importer',choices.map((x,i)=>[String(i),x.name+' · '+(x.result.distance_m/1000).toFixed(1)+' km']),'0');
   tracePreview.append(l,button('Appliquer le tracé au brouillon',()=>{
    if(!live()||id!==seq)return;const chosen=choices[Number(c.value)];if(!chosen)return;
    if(confirm('Importer ce tracé ? Les étapes seront remplacées par les extrémités.'))applyTrace(chosen.result);
   },'btn outline'));
   say(choices.length+' tracé(s) disponible(s). Choisis celui de la journée.');
  }catch(e){if(live()&&id===seq)say(e.message);}
 };
 block.append(fl,tracePreview);editor.append(block);
}
