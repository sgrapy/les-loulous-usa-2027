import {create} from '../../utils/dom.js?v=0.6.12';
import {button,field,selectField,statusNode} from '../../components/account-ui.js?v=0.6.12';
import {DAYS,dateLabel} from './model.js?v=0.6.12';
import {downloadText} from './import.js?v=0.6.12';
import {readDaily,previewDaily,dailyTemplate} from './daily.js?v=0.6.12';

export function renderDailyImport(container,{date,snapshot,commit,live}){
 const c=create('section','prep-card daily-import'),t=(tag,txt,cls='')=>create(tag,cls,txt);
 const [dateLabelEl,dateSelect]=selectField('Date du modèle',DAYS.map(d=>[d,dateLabel(d)]),date);
 const [jsonLabel,json]=field('Fiche journalière JSON','textarea',{rows:14,placeholder:'Colle le JSON d’une ou plusieurs journées ici…'});
 const file=create('input','account-control');file.type='file';file.accept='.json';file.setAttribute('aria-label','Fichier de fiches journalières JSON');
 const msg=statusNode(),preview=create('div','daily-preview');
 let pending=null,sequence=0;
 const invalidate=()=>{pending=null;apply.disabled=true;preview.replaceChildren();msg.textContent='';};
 const action=(title,fn,primary=false)=>button(title,fn,primary?'btn':'btn outline');
 const apply=action('Importer les nouvelles fiches journalières',async()=>{
  if(!pending||!live()||!confirm('Enregistrer les nouvelles fiches ? Les fiches existantes seront conservées.'))return;
  const proposal=pending;apply.disabled=true;
  const ok=await commit(proposal.document,msg,proposal.dates[0],proposal.revision);
  if(!ok&&live())apply.disabled=false;
 },true);apply.disabled=true;
 function analyze(){
  invalidate();try{
   const base=snapshot(),result=previewDaily(base.document,readDaily(json.value));
   pending={...result,revision:base.revision};
   preview.append(t('h3','Aperçu de l’import'),t('p',result.dates.length+' journée(s) · '+result.counts.added+' nouvelles fiches · '+result.counts.preserved+' fiches existantes conservées · '+result.counts.identical+' identiques ignorées.'));
   for(const warning of result.warnings)preview.append(t('p',warning,'prep-warning'));
   for(const d of result.dates){
    const block=create('details','daily-preview-day');block.append(t('summary',dateLabel(d)));
    for(const ch of result.changes.filter(x=>x.date===d)){
     const label={added:'À ajouter',preserved:'Existante conservée',identical:'Identique'}[ch.state];
     const row=create('div','daily-change');row.append(t('span',label,'daily-change-'+ch.state),t('span',ch.title));block.append(row);
    }
    preview.append(block);
   }
   apply.disabled=!result.counts.added;msg.textContent=result.counts.added?'Vérifie l’aperçu puis confirme.':'Aucune nouvelle fiche à enregistrer.';
  }catch(e){msg.textContent=e.message||'Import invalide.';}
 }
 json.oninput=()=>{sequence++;invalidate()};
 file.onchange=async()=>{
  const seq=++sequence;invalidate();const f=file.files?.[0];if(!f)return;
  try{if(f.size>320000)throw Error('Fichier trop volumineux (320 Ko maximum).');const txt=await f.text();if(!live()||seq!==sequence)return;json.value=txt;analyze();}catch(e){if(live()&&seq===sequence)msg.textContent=e.message;}
 };
 const actions=create('div','prep-actions');
 actions.append(action('Charger le modèle dans l’éditeur',()=>{if(json.value&&!confirm('Remplacer le JSON actuellement saisi ?'))return;sequence++;json.value=JSON.stringify(dailyTemplate(dateSelect.value),null,2);invalidate()}),
 action('Télécharger le modèle JSON',()=>downloadText('Fiche_journaliere_'+dateSelect.value+'.json',JSON.stringify(dailyTemplate(dateSelect.value),null,2))));
 c.append(t('h3','Importer une ou plusieurs journées'),t('p','Prépare les fiches avec ChatGPT ou à la main. Le fichier reste privé ; aucune donnée n’est envoyée avant confirmation.'),dateLabelEl,actions,file,jsonLabel,action('Prévisualiser le JSON',analyze,true),msg,preview,apply);container.append(c);
}
