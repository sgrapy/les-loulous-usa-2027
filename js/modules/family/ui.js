import {Auth} from '../../services/auth.js?v=0.8.27';
import {create} from '../../utils/dom.js?v=0.8.27';
import {field,selectField,button} from '../../components/account-ui.js?v=0.8.27';
import {can,sourceError,manualDistances,manualDurations} from '../statistics/daily-model.js?v=0.8.27';
import {periods,datesFor,distanceLabel,timeLabel} from '../statistics/model.js?v=0.8.27';
import {METRICS,GOALS,summarize,familySummary,goalProgress,parsePreferences,format} from './model.js?v=0.8.27';
const metric=(label,value,detail)=>{const a=create('div','statistics-metric');a.append(create('h3','',label),create('strong','',value),create('p','hint',detail));return a};
const table=(heads,rows)=>{const wrap=create('div','statistics-scroll'),t=create('table','statistics-table'),h=create('thead'),hr=create('tr'),b=create('tbody');for(const x of heads){const th=create('th','',x);th.scope='col';hr.append(th)}h.append(hr);for(const row of rows){const tr=create('tr');for(const x of row)tr.append(create('td','',String(x)));b.append(tr)}t.append(h,b);wrap.append(t);return wrap};
export function renderFamily(root,access,rows,live,role){
 if(!['administrator','super_admin'].includes(role))return null;
 const section=create('details','account-panel family-root');section.open=true;section.append(create('summary','','Mes statistiques et la famille'));root.append(section);
 const personal=can(access,'personal','read'),family=can(access,'family','read'),own=rows.filter(r=>r.category==='personal'&&r.validated&&!r.deleted);
 const [lp,cp]=selectField('Période personnelle et familiale',periods,'all'),[lm,cm]=selectField('Indicateur',Object.entries(METRICS),'steps');
 const controls=create('div','statistics-controls');controls.append(lp,lm);section.append(controls);
 const my=create('div','family-personal'),shared=create('div','family-shared'),settings=create('details','account-panel');settings.append(create('summary','','Confidentialité, couleur et objectifs personnels'));
 section.append(my,shared,settings);
 let pref=null,sharedRows=null,busy=false,fetching=false,epoch=0;const msg=create('p','form-message','Chargement des préférences…');msg.setAttribute('role','status');settings.append(msg);
 const dates=()=>datesFor(cp.value);
 function drawOwn(){
  my.replaceChildren();if(!personal){my.append(create('p','hint','Accès aux relevés personnels non accordé.'));return;}
  my.append(create('h3','','Mes relevés validés'));
  const grid=create('div','statistics-grid');for(const k of Object.keys(METRICS)){const s=summarize(own,dates(),k);grid.append(metric(METRICS[k],format(s.value),s.days+' / '+dates().length+' jour(s) renseignés'+(k==='altitude_max_m'?' · maximum':' · cumul')))}my.append(grid);
  const k=cm.value,s=summarize(own,dates(),k);my.append(create('p','hint',can(access,'records','read')&&s.record?'Record sur la période : '+format(s.record.value)+' · '+s.record.day:can(access,'records','read')?'Record : aucune donnée.':'Records non autorisés.'));
  if(pref){const goals=GOALS.filter(k=>Number.isFinite(pref.goals[k]));if(goals.length){my.append(create('h4','','Mes objectifs quotidiens (privés)'));for(const g of goals){const p=goalProgress(own,dates(),g,pref.goals[g]);my.append(create('p','',METRICS[g]+' · objectif '+format(pref.goals[g])+' : '+p.met+' jour(s) atteint(s) sur '+p.known+' renseigné(s) / '+p.total));}}}
  const todayRows=own.filter(r=>dates().includes(r.day));if(todayRows.length)my.append(table(['Date',METRICS[k]],todayRows.map(r=>[r.day,format(r.values[k])])));
 }
 function drawShared(){
  shared.replaceChildren();shared.append(create('h3','','Comparaisons familiales'));
  if(!family){shared.append(create('p','hint','Le super-administrateur doit autoriser la lecture de la catégorie Statistiques familiales.')); return;}
  if(sharedRows===null){shared.append(create('p','hint','Comparaisons indisponibles ou en cours de chargement.'));return;}
  const k=cm.value,group=familySummary(sharedRows,dates(),k);
  shared.append(create('p','hint','Uniquement les valeurs validées partagées volontairement par des voyageurs actifs. Aucune valeur manquante n’est remplacée par zéro.'));
  const grid=create('div','statistics-grid');
  grid.append(metric('Moyenne des voyageurs renseignés',format(group.average),group.people.length+' voyageur(s) · moyenne des '+(k==='altitude_max_m'?'maximums':'cumuls')+' connus, couverture potentiellement différente'));
  if(can(access,'general','read')){const d=manualDistances(rows,dates()),t=manualDurations(rows,dates());grid.append(metric('Trajets communs réalisés',distanceLabel(d.total),d.days+' jour(s) validés · comptés une seule fois'),metric('Durée commune réalisée',timeLabel(t.total),t.days+' jour(s) validés'))}
  shared.append(grid);
  if(!group.people.length){shared.append(create('p','hint','Aucune valeur partagée pour cet indicateur et cette période.'));return;}
  const max=Math.max(1,...group.people.map(p=>Math.abs(p.value)));
  for(const p of group.people){const line=create('div','family-person'),heading=create('div','family-person-label'),dot=create('span','family-color');dot.style.backgroundColor=/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#317a83';heading.append(dot,create('strong','',p.name),create('span','',format(p.value)+' · '+p.days+'/'+dates().length+' j')); const track=create('div','statistics-track'),bar=create('span','statistics-bar');bar.style.width=100*Math.abs(p.value)/max+'%';bar.style.backgroundColor=dot.style.backgroundColor;track.append(bar);line.append(heading);if(p.value>=0&&group.people.every(x=>x.value>=0))line.append(track);shared.append(line)}
  const details=create('details','account-panel');details.append(create('summary','','Détail journalier partagé'),table(['Voyageur','Date',METRICS[k]],sharedRows.filter(r=>dates().includes(r.day)&&Number.isFinite(r.values?.[k])).map(r=>[r.name,r.day,format(r.values[k])])));shared.append(details);
  const ranks=create('details','account-panel');ranks.append(create('summary','','Classement facultatif'),create('p','hint','Seulement les participants volontaires ayant renseigné chaque jour de la période. Les ex æquo ont le même rang.'));if(!can(access,'records','read'))ranks.append(create('p','hint','Droit Records requis.'));else if(group.ranked.length)ranks.append(table(['Rang','Voyageur','Valeur'],group.ranked.map(p=>[p.rank,p.name,format(p.value)])));else ranks.append(create('p','hint','Moins de deux participants volontaires avec une couverture complète.'));shared.append(ranks);
 }
 const change=()=>{drawOwn();drawShared()};cp.onchange=cm.onchange=change;change();
 async function reloadShared(){if(!family||fetching||!live())return;fetching=true;const stamp=epoch;try{const data=await Auth.rpc('loulous_family_read');if(!Array.isArray(data))throw Error();if(live()&&stamp===epoch&&JSON.stringify(data)!==JSON.stringify(sharedRows)){sharedRows=data;drawShared()}}catch{if(live()&&stamp===epoch){sharedRows=null;drawShared()}}finally{fetching=false;if(live()&&stamp!==epoch)void reloadShared()}}
 function drawPrefs(){
  settings.replaceChildren(create('summary','','Confidentialité, couleur et objectifs personnels'),msg);
  settings.append(create('p','hint','Partage privé entre voyageurs autorisés. En cochant un indicateur, tu partages toutes ses valeurs journalières validées (passées et futures) avec les voyageurs ayant le droit Famille. Décoche pour retirer l’accès en ligne. Aucun partage public.'));
  const opts={},grid=create('div','family-checks');
  for(const [k,label] of Object.entries(METRICS)){const [l,c]=field(label,'input',{type:'checkbox',checked:pref.fields.includes(k),disabled:!personal});opts[k]=c;grid.append(l)}settings.append(grid);
  const [lr,cr]=field('Participer aux classements facultatifs','input',{type:'checkbox',checked:pref.ranking,disabled:!personal}),[lc,cc]=field('Ma couleur','input',{type:'color',value:pref.color});settings.append(lr,lc);
  const goals={};if(personal){settings.append(create('h4','','Objectifs quotidiens privés (facultatifs)'));for(const k of GOALS){const [l,c]=field(METRICS[k],'input',{type:'number',step:k==='walk_km'?'.01':'1',min:'0',value:pref.goals[k]??''});goals[k]=c;settings.append(l)}}
  const actions=create('div','statistics-controls');
  async function save(revoke=false){if(busy||!live())return;let p;try{p=parsePreferences(revoke?[]:Object.keys(opts).filter(k=>opts[k].checked),revoke?false:cr.checked,cc.value,personal?Object.fromEntries(Object.entries(goals).map(([k,c])=>[k,c.value])):{})}catch(e){msg.textContent=e.message;return}
   if(!revoke&&p.p_fields.length&&!confirm('Partager les valeurs validées sélectionnées avec les voyageurs autorisés ?'))return;
   busy=true;for(const b of actions.children)b.disabled=true;
   try{const rev=await Auth.rpc('loulous_family_preferences_save',{...p,p_revision:pref.revision});if(!live())return;pref={fields:p.p_fields,ranking:p.p_ranking,color:p.p_color,goals:p.p_goals,revision:rev};msg.textContent=revoke?'Partage retiré.':'Préférences enregistrées.';drawPrefs();drawOwn();epoch++;sharedRows=null;drawShared();await reloadShared()}catch(e){if(live())msg.textContent=sourceError(e)}finally{busy=false;for(const b of actions.children)b.disabled=false}
  }
  if(personal)actions.append(button('Enregistrer mes préférences',()=>save()));actions.append(button('Retirer tous mes partages',()=>save(true),'btn outline'));settings.append(actions);
 }
 void (async()=>{try{const result=await Auth.rpc('loulous_family_preferences');if(!live())return;if(!result||!Array.isArray(result.fields)||!result.goals||!Number.isInteger(result.revision))throw Error();pref=result;msg.textContent='';drawPrefs();drawOwn()}catch(e){if(live())msg.textContent=sourceError(e)}})();
 void reloadShared();
 return reloadShared;
}
