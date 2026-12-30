import {weather} from '../media/photo-geo.js?v=0.8.19';
import {create as el} from '../../utils/dom.js?v=0.8.19';
import {cities,states,stateIndex,skies,dates,badge} from './context-values.js?v=0.8.19';
import {COLLECTIONS} from '../media/sticker-catalog.js?v=0.8.19';
export function contextPanel(meta,city,add,packs){
 const box=el('details','context-badges'),fields=el('div'),choices=el('div','layer-tools');
 box.append(el('summary','','Stickers du voyage · lieu, heure et chiffres'),el('p','','Suggestions locales à vérifier. Heure de l’appareil sans conversion. Météo automatique par lieu arrondi. Kilomètres à renseigner. Seuls les stickers ajoutés seront partagés.'),fields,choices);
 function field(title,type,value,values){
  const label=el('label','',title),i=el(values?'select':'input');
  if(values)for(const v of ['',...values]){const o=el('option','',v||'—');o.value=v;i.append(o)}
  else i.type=type;
  i.value=value||'';label.append(i);fields.append(label);i.oninput=draw;return i;
 }
 const town=field('Ville proposée','',meta.city||cities.find(c=>c.toLowerCase()===city.trim().toLowerCase()),cities);
 const region=field('État','',states[stateIndex[cities.indexOf(town.value)]],states);
 const date=field('Date','date',meta.date),time=field('Heure','time',meta.time),sky=field('Météo','','',skies),temp=field('Température en °C','number'),km=field('Kilomètres cumulés','number');
 temp.min=-60;temp.max=60;km.min=0;km.max=20000;
 date.min='2000-01-01';date.max='2099-12-31';
 function local(){
  region.value=states[stateIndex[cities.indexOf(town.value)]]||'';
  const pack=COLLECTIONS.find(c=>c.label===town.value);
  if(pack){packs.value=pack.id;packs.onchange()}
  draw();
 }
 function draw(){
  choices.replaceChildren();
  const values=dates(date.value);
  if(cities.includes(town.value))values.unshift(cities.indexOf(town.value));
  if(states.includes(region.value))values.push(50+states.indexOf(region.value));
  if(skies.includes(sky.value))values.push(100+skies.indexOf(sky.value));
  if(time.value){const [h,m]=time.value.split(':').map(Number);values.push(38000+h*60+m)}
  for(const [input,offset] of [[temp,190],[km,41000]])if(input.value&&input.validity.valid)values.push(offset+Number(input.value));
  for(const n of values){
   const b=el('button','btn outline','＋ '+badge(n)[1]);b.type='button';b.onclick=()=>add('@'+n);choices.append(b);
  }
  if(!values.length)choices.append(el('p','','Renseigne une valeur pour créer un sticker.'));
 }
 const note=el('p');box.append(note);temp.readOnly=true;
 let seq=0,timer;
 function refresh(){
  const stamp=++seq;clearTimeout(timer);temp.value='';sky.value='';draw();
  note.textContent='Recherche météo…';
  timer=setTimeout(async()=>{
   try{
    const m=await weather(meta.location,date.value,time.value,town.value);
    if(seq!==stamp)return;
    if(!m)throw Error();
    temp.value=m.temp;sky.value=m.sky;draw();
    note.textContent='Open-Meteo · estimation horaire locale · '+m.temp+' °C';
   }catch{if(seq===stamp)note.textContent='Température indisponible. Vérifie la date, l’heure, le lieu et la connexion.'}
  },350);
 }
 town.oninput=()=>{local();refresh()};date.oninput=time.oninput=refresh;local();refresh();return box;
}
