import {Auth} from '../../services/auth.js?v=0.8.10';
import {create} from '../../utils/dom.js?v=0.8.10';
import {button,field,selectField} from '../../components/account-ui.js?v=0.8.10';
import {DAYS} from '../preparation/model.js?v=0.8.10';
import {CATEGORIES} from '../statistics/daily-model.js?v=0.8.10';
import {exportable,validateProjection,createDraft,syncStatus,discard,rebase} from './model.js?v=0.8.10';
import {readStatsVault,clearStatsVault,decryptStats,saveStats,STATS_KEY} from './vault.js?v=0.8.10';
import {METRICS,availableMetrics,dailySeries,numberLabel,coverage,drawMetricChart} from './summary.js?v=0.8.10';
import {exportData,tables,csv,zip,excel,htmlPrint,archive} from './export.js?v=0.8.10';
let active=null;
export const disposeStatsTransfer=()=>{active?.();active=null};
const err=e=>e?.status===403||e?.status===401?'Droits insuffisants ou session expirée.':e?.code==='STATS_CONFLICT'?'Conflit de révision. Actualise les données.':e?.message||'Action non validée.';
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
export function renderStatsTransfer(root,access,live,uid,role){
 const cats=exportable(access);if(!cats.length&&!readStatsVault())return;
 const panel=create('details','account-panel stats-transfer'),status=create('p','form-message');panel.append(create('summary','','Exports et statistiques hors connexion'),create('p','hint','Les droits Consulter et Exporter sont vérifiés par le serveur. Les fichiers téléchargés sont privés et restent en clair sur ton appareil : ne les partage pas sans vérification. Ni GPS brut ni statistiques des autres voyageurs ne sont exportés.'),status);root.append(panel);
 const inputs={},grid=create('div','statistics-controls');for(const c of cats){const [l,v]=field(CATEGORIES[c],'input',{type:'checkbox',checked:false});inputs[c]=v;grid.append(l)}
 const [lf,cf]=selectField('Du',DAYS.map(d=>[d,d]),DAYS[0]),[lt,ct]=selectField('Au',DAYS.map(d=>[d,d]),DAYS.at(-1));panel.append(grid,lf,lt);
 const selection=()=>Object.keys(inputs).filter(k=>inputs[k].checked);
 const req=async(categories,from,to)=>{if(!categories.length||from>to)throw Error('Choisis au moins une catégorie et une période valide.');const p=validateProjection(await Auth.rpc('loulous_stats_export_v078',{p_categories:categories,p_from:from,p_to:to}));if(p.owner!==uid||!live())throw Error('Compte ou écran modifié.');return p};
 const format=[['json','JSON'],['csv','CSV (archive de 3 tableaux)'],['xlsx','Excel XLSX'],['zip','Archive ZIP complète'],['pdf','Imprimer / enregistrer en PDF'],['png','Graphique PNG']];
 const [lformat,cformat]=selectField('Format d’export',format,'json');panel.append(lformat);
 const [lmetric,cmetric]=selectField('Indicateur du graphique',METRICS.map(m=>[m.id,m.label]),'transport');lmetric.hidden=true;panel.append(lmetric);cformat.onchange=()=>{lmetric.hidden=cformat.value!=='png'};
 const preview=create('div','statistics-content');panel.append(preview);let previewEpoch=0;
 panel.append(button('Vérifier la couverture des données',async()=>{if(busy||!ok())return;busy=true;const ticket=++previewEpoch;preview.replaceChildren();try{const p=await req(selection(),cf.value,ct.value);if(!ok()||ticket!==previewEpoch)return;preview.append(create('p','hint','Période vérifiée : '+p.from+' au '+p.to));for(const c of coverage(p))preview.append(create('p','',CATEGORIES[c.category]+' : '+c.validated+' validés, '+c.drafts+' brouillons, '+c.missing+' jours sans relevé'));for(const m of availableMetrics(p)){const a=dailySeries(p,m.id);preview.append(create('p','',m.label+' : '+numberLabel(a.total)+(a.total===null?'':' '+m.unit)+' · '+a.known+'/'+a.days+' jours'+(a.partial?' · couverture partielle':'')));}}catch(e){if(ok())status.textContent=err(e)}finally{busy=false}},'btn outline'));
 for(const c of [...Object.values(inputs),cf,ct])c.onchange=()=>{previewEpoch++;preview.replaceChildren()};
 let busy=false,dead=false,draft=null,raw=null,secret='',remote=null,epoch=0,last=0;
 const ok=()=>!dead&&live();
 const vaultPanel=create('div','account-panel'),state=create('p','hint'),actions=create('div'),detail=create('div');
 async function runExport(){if(busy||!ok())return;const kind=cformat.value,metric=cmetric.value,popup=kind==='pdf'?window.open('','_blank'):null;if(kind==='pdf'&&!popup){status.textContent='Fenêtre bloquée : autorise les fenêtres ou utilise l’archive ZIP.';return}
 if(!confirm('Exporter seulement les catégories sélectionnées ? Les fichiers ne sont pas chiffrés.')){popup?.close();return}
 busy=true;try{const p=await req(selection(),cf.value,ct.value);if(!ok()){popup?.close();return}const stem='USA-2027-statistiques';
 if(kind==='json')download(stem+'.json',JSON.stringify(exportData(p),null,2),'application/json');
 else if(kind==='csv')download(stem+'-csv.zip',zip(tables(p).map(([n,r])=>[n.toLowerCase()+'.csv',csv(r)])),'application/zip');
 else if(kind==='xlsx')download(stem+'.xlsx',excel(p),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
 else if(kind==='zip')download(stem+'.zip',archive(p),'application/zip');
 else if(kind==='png'){const canvas=document.createElement('canvas');drawMetricChart(canvas,p,metric);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('Image non générée.');if(!ok())return;download(stem+'-'+metric+'.png',blob,'image/png');}
 else{popup.document.open();popup.document.write(htmlPrint(p));popup.document.close();popup.focus();popup.print()}
 status.textContent='Export préparé.';
 }catch(e){popup?.close();if(ok())status.textContent=err(e)}finally{busy=false}}
 panel.append(button('Exporter les catégories sélectionnées',runExport,'btn outline'));
 if(!['administrator','super_admin'].includes(role))return;
 panel.append(vaultPanel);vaultPanel.append(create('h3','','Coffre des statistiques'),create('p','hint','7 jours, phrase secrète de 12 caractères minimum. Saisies quotidiennes hors ligne, bilans et registre en lecture seule. La révocation ne peut pas être contrôlée hors ligne. À la reconnexion, tous les droits sont vérifiés avant d’afficher ou synchroniser.'),state,actions,detail);
 const [lp,cp]=field('Phrase secrète du coffre statistiques','input',{type:'password',maxLength:256,autocomplete:'off'});vaultPanel.append(lp);
 const [la,ca]=field('Synchroniser automatiquement les relevés sans conflit après déverrouillage','input',{type:'checkbox',checked:false});vaultPanel.append(la);
 function lock(msg='Coffre verrouillé.'){epoch++;draft=null;remote=null;secret='';raw=null;cp.value='';last=0;detail.replaceChildren();if(ok()){state.textContent=msg;drawActions()}}
 function drawActions(){actions.replaceChildren();if(draft){actions.append(button('Synchroniser les relevés',()=>syncAll(),'btn'),button('Verrouiller le coffre statistiques',()=>lock(),'btn outline'));return}
 if(!readStatsVault()){actions.append(button('Créer la copie chiffrée',make,'btn'));state.textContent='Aucune copie chiffrée.'}else{actions.append(button('Déverrouiller pour synchroniser',unlock,'btn'));state.textContent='Copie chiffrée présente.'}
 actions.append(button('Effacer la copie de statistiques',()=>{if(confirm('Effacer cette copie et tous ses relevés non synchronisés ?')){clearStatsVault();lock('Copie effacée.')}},'btn outline'));
 const link=create('a','btn outline','Ouvrir les statistiques hors connexion');link.href='./offline.html?v=0.8.10';actions.append(link);
 }
 const getRemote=()=>req(Object.keys(draft.projection.permissions),draft.projection.from,draft.projection.to);
 async function make(){if(busy||readStatsVault()||!ok())return;const phrase=cp.value,e=epoch;cp.value='';busy=true;try{const p=await req(selection(),cf.value,ct.value);const d=createDraft(p);await saveStats(null,d,phrase,()=>ok()&&e===epoch);if(ok()&&e===epoch){state.textContent='Copie créée pour 7 jours.';drawActions()}}catch(e){if(ok())status.textContent=err(e)}finally{busy=false}}
 async function unlock(){if(busy||!ok())return;const stored=readStatsVault(),phrase=cp.value,e=++epoch;cp.value='';busy=true;try{const next=await decryptStats(stored,phrase,{allowExpired:true});if(next.projection.owner!==uid)throw Error('Cette copie appartient à un autre compte.');
 const current=await req(Object.keys(next.projection.permissions),next.projection.from,next.projection.to);if(!ok()||epoch!==e||readStatsVault()!==stored)return;draft=next;secret=phrase;raw=stored;remote=current;last=Date.now();drawActions();draw();if(ca.checked){busy=false;await syncAll()}}catch(e){if(ok())status.textContent=err(e)}finally{busy=false}}
 async function persist(next){const e=epoch,saved=await saveStats(raw,next,secret,()=>ok()&&e===epoch);if(!ok()||e!==epoch)throw Error('Coffre verrouillé.');raw=saved;draft=next;last=Date.now()}
 function draw(){detail.replaceChildren();if(!draft||!remote)return;state.textContent=draft.pending.length+' relevé(s) en attente · dernière copie serveur : '+new Date(draft.projection.generated_at).toLocaleString('fr-FR');
 for(const item of draft.pending){const s=syncStatus(item,remote),c=create('div','account-panel');c.append(create('h4','',item.day+' · '+CATEGORIES[item.category]),create('p','hint',({ready:'Prêt à envoyer',confirmed:'Déjà confirmé côté serveur',denied:'Droits insuffisants',conflict:'Conflit de révision'}[s.status])));if(s.status==='conflict'){c.append(create('p','','Valeurs locales : '+JSON.stringify(item.values)),create('p','','Valeurs serveur : '+JSON.stringify(s.remote?.values||{})),button('Conserver la version serveur',()=>resolve(item,false),'btn outline'),button('Garder ma version locale',()=>resolve(item,true),'btn outline'))}detail.append(c)}
 if(!draft.pending.length)detail.append(create('p','hint','Aucune modification en attente. Tu peux renouveler la copie avec les droits actuels.'),button('Renouveler la copie pour 7 jours',renew,'btn outline'));
 }
 async function renew(){if(busy||!draft||draft.pending.length||!ok())return;busy=true;const e=epoch;try{const current=await getRemote();if(!draft||!ok()||e!==epoch)return;await persist(createDraft(current));remote=current;draw();status.textContent='Copie renouvelée.'}catch(e){if(ok())status.textContent=err(e)}finally{busy=false}}
 async function resolve(item,local){if(busy||!draft||!ok()||!confirm(local?'Rebaser ta version sur la révision serveur affichée ? Elle sera envoyée seulement lors de la prochaine synchronisation.':'Abandonner la modification locale et garder le serveur ?'))return;busy=true;const e=epoch;try{const current=await getRemote();if(!draft||!ok()||e!==epoch)return;const s=syncStatus(item,current);if(local&&s.status==='denied')throw Error('Droits insuffisants.');const shown=syncStatus(item,remote);if(local&&(s.remote?.revision||0)!==(shown.remote?.revision||0)){remote=current;draw();throw Error('Le serveur a changé. Vérifie le nouveau conflit.')}await persist({... (local?rebase(draft,item,s.remote):discard(draft,item)),projection:current});remote=current;draw()}catch(e){if(ok())status.textContent=err(e)}finally{busy=false}}
 async function syncAll(){if(busy||!draft||!ok())return;busy=true;const token=epoch;try{let current=await getRemote(),done=0,total=draft.pending.length;for(const item of [...draft.pending]){if(!ok()||token!==epoch||!draft)return;status.textContent='Synchronisation : '+(++done)+' / '+total+' relevés examinés.';const s=syncStatus(item,current);if(s.status==='ready'){await Auth.rpc('loulous_stats_sync_v078',{p_day:item.day,p_category:item.category,p_values:item.values,p_sources:item.sources,p_validated:item.validated,p_revision:item.baseRevision});if(!draft||token!==epoch)return;current=await getRemote();if(!draft||token!==epoch)return;if(syncStatus(item,current).status!=='confirmed')continue;}else if(s.status!=='confirmed')continue;
 await persist({...discard(draft,item),projection:current});}
 if(!draft||token!==epoch)return;await persist({...draft,projection:current});remote=current;draw();status.textContent=draft.pending.length?'Certaines modifications restent en attente.':'Tous les relevés en attente confirmés par le serveur.';}catch(e){if(ok()&&draft&&token===epoch){status.textContent=err(e);try{const current=await getRemote();if(ok()&&draft&&token===epoch){remote=current;draw()}}catch{if(token===epoch)lock('Droits non vérifiables : copie verrouillée.')}}}finally{busy=false}}
 const touch=()=>{if(draft)last=Date.now()};const hide=()=>{if(document.hidden){previewEpoch++;preview.replaceChildren();lock()}};const storage=e=>{if(e.key===STATS_KEY)lock('La copie a changé.')};const pagehide=()=>lock();const online=()=>{if(draft&&ca.checked&&ok()&&!busy)void syncAll()};
 for(const ev of ['pointerdown','keydown','input'])document.addEventListener(ev,touch);document.addEventListener('visibilitychange',hide);window.addEventListener('storage',storage);window.addEventListener('pagehide',pagehide);window.addEventListener('online',online);
 const timer=setInterval(()=>{if(draft&&Date.now()-last>=300000)lock('Verrouillage après 5 minutes d’inactivité.')},1000);
 active=()=>{dead=true;epoch++;draft=null;secret='';raw=null;remote=null;cp.value='';detail.replaceChildren();globalThis.clearInterval?.(timer);for(const ev of ['pointerdown','keydown','input'])document.removeEventListener?.(ev,touch);document.removeEventListener?.('visibilitychange',hide);window.removeEventListener?.('storage',storage);window.removeEventListener?.('pagehide',pagehide);window.removeEventListener?.('online',online)};
 drawActions();
}
