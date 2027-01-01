import {sourceLabel,manualSources} from './import-model.js?v=0.8.31';
import {Auth} from '../../services/auth.js?v=0.8.31';
import {create} from '../../utils/dom.js?v=0.8.31';
import {button,field,selectField} from '../../components/account-ui.js?v=0.8.31';
import {DAYS,dateNow} from '../preparation/model.js?v=0.8.31';
import {CATEGORIES,FIELDS,can,parseValues,sourceError} from './daily-model.js?v=0.8.31';
export function renderDaily(root,access,rows,live,refresh,selected=null){
 const cats=Object.keys(FIELDS).filter(c=>can(access,c,'read'));
 if(!cats.length)return;
 const panel=create('section','account-panel stats-daily');panel.append(create('h3','','Relevés quotidiens'),create('p','hint','Laisse les champs inconnus vides. Tes relevés personnels restent privés ; seules les valeurs validées que tu choisis de partager apparaissent dans le tableau familial. Les autres relevés sont communs au voyage.'));
 root.append(panel);
 let date=DAYS.includes(selected?.date)?selected.date:DAYS.includes(dateNow())?dateNow():DAYS[1],category=cats.includes(selected?.category)?selected.category:cats[0],busy=false,request=0;
 const [ld,cd]=selectField('Journée',DAYS.map(d=>[d,d.slice(8)+' juillet']),date),[lc,cc]=selectField('Catégorie',cats.map(c=>[c,CATEGORIES[c]]),category);
 const controls=create('div','statistics-controls');controls.append(ld,lc);panel.append(controls);
 const form=create('div','stats-daily-form'),msg=create('p','form-message');msg.setAttribute('role','status');panel.append(form,msg);
 const redraw=()=>{
  request++;msg.textContent='';form.replaceChildren();
  const row=rows.find(r=>r.day===date&&r.category===category),exists=!!row&&!row.deleted;
  const write=can(access,category,exists?'update':'create');
  const inputs={},grid=create('div','stats-fields');
  for(const [key,label,max,step,min=0] of FIELDS[category]){
   const [l,c]=field(label,'input',{type:'number',min:String(min),max:String(max),step:String(step||.01),value:exists&&Object.hasOwn(row.values,key)?String(row.values[key]):'',disabled:!write});inputs[key]=c;if(exists&&Object.hasOwn(row.values,key))l.append(create('small','hint',sourceLabel(row.sources?.[key])));grid.append(l);
  }
  form.append(create('p','hint',exists?'Relevé · '+(row.validated?'Validé':'Brouillon')+' · révision '+row.revision+' · '+new Date(row.updated_at).toLocaleString('fr-FR'):'Aucun relevé pour cette catégorie et cette journée.'),grid);
  const [lv,cv]=field('Valider le relevé','input',{type:'checkbox',checked:exists&&row.validated,disabled:!write});form.append(lv);
  const actions=create('div','statistics-controls'),history=create('div','stats-history');form.append(actions,history);
  async function save(action){
   if(busy||!live())return;
   let values={};if(action==='save'){try{values=parseValues(category,Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value])))}catch(e){msg.textContent=e.message;return}}
   if(action==='delete'&&!confirm('Retirer ce relevé ? Les anciennes versions restent dans l’historique.'))return;
   busy=true;const stamp=request,day=date,cat=category;for(const b of actions.children)b.disabled=true;cd.disabled=cc.disabled=true;
   try{await Auth.rpc('loulous_stats_write_v072',{p_day:day,p_category:cat,p_values:values,p_sources:action==='save'?manualSources(values,row):{},p_validated:action==='save'&&cv.checked,p_revision:row?.revision||0,p_action:action});if(live())await refresh('Relevé enregistré.',{date:day,category:cat})}
   catch(e){if(live()&&stamp===request)msg.textContent=sourceError(e)}
   finally{busy=false;if(live()&&stamp===request){for(const b of actions.children)b.disabled=false;cd.disabled=cc.disabled=false}}
  }
  if(write)actions.append(button('Enregistrer le relevé',()=>save('save')));
  if(exists&&can(access,category,'delete'))actions.append(button('Retirer le relevé',()=>save('delete'),'btn outline'));
  if(row)actions.append(button('Historique',async()=>{const stamp=++request;history.replaceChildren(create('p','hint','Chargement…'));try{const list=await Auth.rpc('loulous_stats_history',{p_day:date,p_category:category});if(!live()||stamp!==request)return;history.replaceChildren();for(const h of list){const item=create('div','stats-history-entry');item.append(create('strong','','Révision '+h.revision+' · '+(h.deleted?'Retiré':h.validated?'Validé':'Brouillon')),create('p','hint',new Date(h.updated_at).toLocaleString('fr-FR')));for(const [key,label] of FIELDS[category])if(Object.hasOwn(h.values,key))item.append(create('p','',label+' : '+h.values[key]+' · '+sourceLabel(h.sources?.[key])));history.append(item)}if(!list.length)history.append(create('p','hint','Aucun historique.'))}catch(e){if(live()&&stamp===request)history.replaceChildren(create('p','hint',sourceError(e)))}},'btn outline'));
 };
 cd.onchange=()=>{date=cd.value;redraw()};cc.onchange=()=>{category=cc.value;redraw()};redraw();
}
