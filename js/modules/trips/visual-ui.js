import {create} from '../../utils/dom.js?v=0.6.12';
import {field,selectField,button} from '../../components/account-ui.js?v=0.6.12';
import {styleChoices} from '../cartography/providers.js?v=0.6.12';
import {makeTimeline,normalizeTripPrefs,readTripPrefs,saveTripPrefs} from './playback.js?v=0.6.12';
export function makeVisualPanel(parent,uid,callbacks){
 const root=create('section','trip-visual'),play=create('div','trip-playback'),opts=create('details','trip-visual-settings'),prefsBox=create('div','trip-visual-grid');
 let prefs=readTripPrefs(uid),route=null,resultRef=null,timeline=null,progress=0,timer=null,last=0,closed=false;
 const [styleL,style]=selectField('Fond de carte du trajet',styleChoices,prefs.style);
 const [colorL,color]=field('Couleur du tracé','input',{type:'color',value:prefs.color});
 const [widthL,width]=selectField('Épaisseur',[['3','Fine'],['5','Normale'],['8','Épaisse']],String(prefs.width));
 const [patternL,pattern]=selectField('Trait',[['solid','Continu'],['dash','Tirets']],prefs.pattern);
 const [opacityL,opacity]=selectField('Opacité',[['0.5','50 %'],['0.75','75 %'],['1','100 %']],String(prefs.opacity));
 const [vehicleL,vehicle]=selectField('Véhicule animé',[['auto','Selon le transport'],['dot','Point'],['car','Voiture'],['walk','Marche'],['air','Avion'],['train','Train'],['ferry','Bateau'],['transit','Bus']],prefs.vehicle);
 const [compareL,compare]=field('Superposer les variantes enregistrées du même jour','input',{type:'checkbox',checked:false});
 const [followL,follow]=field('Suivre le véhicule','input',{type:'checkbox',checked:false});
 const [speedL,speed]=selectField('Durée de lecture',[['15','15 secondes'],['30','30 secondes'],['60','1 minute'],['120','2 minutes']],'30');
 const [seekL,seek]=field('Progression du tracé','input',{type:'range',min:0,max:1000,step:1,value:0});
 const status=create('p','hint',''),counter=create('p','trip-play-counter',''),caption=create('p','hint','Simulation à vitesse constante le long de la géométrie, pas un déplacement réel. Les variantes grises ne sont pas cumulées.');
 const playBtn=button('Lire le trajet',()=>start()),pauseBtn=button('Pause',()=>pause(),'btn outline'),resetBtn=button('Revenir au départ',()=>{pause();progress=0;emit()},'btn outline');
 const reduced=()=>document.documentElement.dataset.reduceMotion==='true'||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
 function emit(){if(closed)return;seek.value=String(Math.round(progress*1000));const total=route?.result?.distance_m;
  counter.textContent=timeline?Math.round(progress*100)+' % · '+(total*progress/1000).toFixed(1)+' / '+(total/1000).toFixed(1)+' km estimés':'Calcule ou importe un tracé pour afficher sa progression.';
  callbacks.position(timeline?timeline.at(progress):null,follow.checked&&!reduced());}
 function controls(){playBtn.disabled=!timeline||timer!==null||reduced();pauseBtn.disabled=timer===null;seek.disabled=!timeline;resetBtn.disabled=!timeline;}
 function pause(){if(timer!==null)clearInterval(timer);timer=null;controls();}
 function start(){if(closed||!timeline||timer!==null||reduced())return;if(progress>=1)progress=0;last=Date.now();timer=setInterval(()=>{if(closed||reduced()||document.hidden){pause();return}const now=Date.now();progress=Math.min(1,progress+Math.min(now-last,250)/(1000*Number(speed.value)));last=now;emit();if(progress>=1)pause()},33);controls();emit();}
 seek.oninput=()=>{pause();progress=Number(seek.value)/1000;emit()};
 follow.onchange=()=>emit();
 const onVisibility=()=>{if(document.hidden)pause()};document.addEventListener('visibilitychange',onVisibility);
 function apply(){prefs=normalizeTripPrefs({style:style.value,color:color.value,width:Number(width.value),pattern:pattern.value,opacity:Number(opacity.value),vehicle:vehicle.value});status.textContent=saveTripPrefs(uid,prefs)?'Affichage mémorisé sur cet appareil.':'Préférences non mémorisées.';callbacks.visual(prefs)}
 for(const x of [style,color,width,pattern,opacity,vehicle])x.onchange=apply;
 compare.onchange=()=>callbacks.compare(compare.checked);
 opts.append(create('summary','','Personnalisation du tracé'),prefsBox,status);
 prefsBox.append(colorL,widthL,patternL,opacityL,vehicleL,button('Réinitialiser',()=>{const p=normalizeTripPrefs(null);style.value=p.style;color.value=p.color;width.value=String(p.width);pattern.value=p.pattern;opacity.value=String(p.opacity);vehicle.value=p.vehicle;apply()},'btn outline'));
 root.append(styleL,compareL,opts,play);play.append(create('h3','','Lecture du trajet'),seekL,counter,speedL,followL,playBtn,pauseBtn,resetBtn,caption);
 parent.append(root);controls();emit();
 return {prefs:()=>prefs,compare:()=>compare.checked,setRoute(r){if(route?.id!==r?.id||resultRef!==r?.result){pause();progress=0;timeline=makeTimeline(r?.result?.coordinates);resultRef=r?.result;route=r;controls();emit();}else{route=r;controls()}},sync(){emit()},dispose(){closed=true;pause();document.removeEventListener('visibilitychange',onVisibility);}};
}
