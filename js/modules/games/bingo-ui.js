import {Auth} from '../../services/auth.js?v=0.9.11';
import {create as el} from '../../utils/dom.js?v=0.9.11';
import {CONFIG} from '../../config.js?v=0.9.11';
import {coords} from './plates-model.js?v=0.9.11';
import {FREE,normalizeBingo,boardProgress,patternName,relatedBoards} from './bingo-model.js?v=0.9.11';
const btn=(t,f)=>{const b=el('button','btn outline',t);b.type='button';b.onclick=f;return b};
const select=(label,choices,value)=>{const s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of choices){const o=el('option','',t);o.value=v;s.append(o)}s.value=value??choices[0]?.[0]??'';return s};
const label=(t,x)=>{const l=el('label','bingo-field',t);l.append(x);return l};
const fmt=v=>new Date(v).toLocaleString('fr-FR');
export async function renderBingo(root,{current,back,mode:initialMode}){
 let mode=initialMode||(Date.now()<Date.parse(CONFIG.departure)?'test':'real'),data=null,chosen=null,selection=null,lastCode=null,pending=null,busy=false,seq=0,showArchived=false;
 const panel=el('section','bingo-panel'),header=el('div','plates-header'),status=el('p','hint'),body=el('div','bingo-body');
 const modeSel=select('Mode de jeu',[['test','Simulation (XP séparés)'],['real','Voyage réel']],mode);
 header.append(btn('← Jeux et défis',()=>{if(!busy&&(!pending||confirm('Quitter la tentative non confirmée ?')))back()}),el('h2','','Les bingos des Loulous'));
 status.setAttribute('role','status');panel.append(header,modeSel,status,body);root.replaceChildren(panel);
 const alive=()=>current()&&panel.isConnected;
 const error=e=>String(e?.code||e?.message||'').includes('ACCESS_DENIED')?'Accès suspendu ou photo non autorisée.':String(e?.code||e?.message||'').includes('BINGO_LIMIT')?'Limite de 10 grilles actives ou 200 parties atteinte. Archive une grille active si possible.':'Opération non confirmée. Vérifie le réseau et la migration 0.9.11.';
 modeSel.onchange=()=>{if(busy||pending){modeSel.value=mode;return}mode=modeSel.value;chosen=selection=lastCode=null;void load()};
 async function load(message=''){
  const n=++seq;status.textContent='Chargement…';body.replaceChildren();
  try{const r=normalizeBingo(await Auth.rpc('loulous_bingo_read',{p_mode:mode}),mode);if(!alive()||n!==seq)return;data=r;status.textContent=message||(mode==='test'?'Simulation : aucun XP ne compte pour le voyage réel.':'Parties réelles synchronisées entre appareils.');draw()}
  catch(e){if(alive()&&n===seq){status.textContent=error(e);body.replaceChildren(btn('Réessayer',()=>load(message)))}}
 }
 async function run(action,args,onSuccess,controls){
  if(busy||!alive())return;
  busy=true;modeSel.disabled=true;controls.forEach(c=>c.disabled=true);status.textContent='Enregistrement…';
  let result;
  try{result=await Auth.rpc(action,args)}catch(e){if(alive()){busy=false;status.textContent=error(e)+' Réessaie la même opération ou abandonne pour actualiser.';controls.forEach(c=>c.disabled=false)}return}
  if(!alive())return;busy=false;pending=null;modeSel.disabled=false;await onSuccess(result);
 }
 function draw(){
  if(!alive()||!data)return;body.replaceChildren();
  const stats=el('div','games-grid');
  for(const [t,x] of [['Mes XP bingo',data.xp],['XP bingo famille',data.family_xp]]){const c=el('div','games-card');c.append(el('span','hint',t),el('strong','games-level',x+' XP'));stats.append(c)}body.append(stats);
  const setup=el('details','games-card bingo-setup');setup.append(el('summary','','Nouvelle grille de bingo'));
  const theme=select('Thème',[...data.themes.values()].map(t=>[t.code,t.icon+' '+t.name]));
  const scope=select('Participation',[['family','Famille (une grille commune)'],['individual','Individuel (ma grille)']]);
  const layout=select('Disposition',[['random','Aléatoire'],['fixed','Identique (ordre fixe)']]);
  const free=el('input');free.type='checkbox';free.checked=true;
  const createBtn=btn('Créer la grille 5 × 5',()=>{
   if(!pending){
    if(mode==='real'&&Date.now()<Date.parse(CONFIG.departure)&&!confirm('Créer une grille réelle avant le départ ?'))return;
    pending={kind:'create',args:{p_id:crypto.randomUUID(),p_mode:mode,p_scope:scope.value,p_theme:theme.value,p_layout:layout.value,p_free:free.checked}};
   }
   if(pending.kind!=='create')return;
   [theme,scope,layout,free].forEach(c=>c.disabled=true);createBtn.textContent='Réessayer la création';cancelCreate.hidden=false;
   void run('loulous_bingo_create',pending.args,async id=>{chosen=id;selection=null;await load('Grille créée. À toi de jouer !')},[createBtn,cancelCreate]);
  });
  const cancelCreate=btn('Abandonner et actualiser',()=>{if(!busy){pending=null;modeSel.disabled=false;void load()}});cancelCreate.hidden=true;
  setup.append(label('Thème',theme),label('Participation',scope),label('Disposition',layout),label('Case centrale libre',free),createBtn,cancelCreate);
  setup.open=!data.boards.some(b=>!b.archived_at);body.append(setup);
  const boards=data.boards.filter(b=>showArchived||!b.archived_at);
  const picker=select('Mes parties',[['','Choisir une partie…'],...boards.map(b=>[b.id,data.themes.get(b.theme).name+' · '+(b.scope==='family'?'Famille':'Moi')+' · '+boardProgress(b).count+'/25'+(b.archived_at?' · Archivée':'')])],chosen||'');
  if(!boards.some(b=>b.id===chosen)){chosen=boards[0]?.id||null;picker.value=chosen||''}
  picker.onchange=()=>{if(!busy&&!pending){chosen=picker.value||null;selection=lastCode=null;draw()}else picker.value=chosen||''};
  const archiveToggle=btn(showArchived?'Masquer les archives':'Voir les archives',()=>{if(!busy&&!pending){showArchived=!showArchived;draw()}});
  const refresh=btn('Actualiser les grilles',()=>{if(!busy&&!pending)void load()});
  const toolbar=el('div','plates-controls');toolbar.append(picker,archiveToggle,refresh);body.append(toolbar);
  const b=data.boards.find(x=>x.id===chosen);if(!b)return;
  const t=data.themes.get(b.theme),p=boardProgress(b),card=el('section','games-card bingo-play');
  const bar=el('progress');bar.max=25;bar.value=p.count;bar.setAttribute('aria-label','Progression de la grille');
  card.append(el('h3','',t.icon+' '+t.name),el('p','hint',(b.scope==='family'?'Grille familiale':'Grille individuelle')+(b.archived_at?' · Archivée':'')+' · '+fmt(b.created_at)),el('strong','games-level',p.count+' / 25 · '+Math.round(p.count/25*100)+' %'),bar);
  const patterns=el('div','bingo-patterns');for(const k of p.patterns)patterns.append(el('span','bingo-badge','✓ '+patternName(k)));
  if(p.patterns.length)card.append(patterns);if(p.complete)card.append(el('strong','bingo-complete','BINGO ! Grille complète 🏆'));
  const grid=el('div','bingo-grid');grid.setAttribute('aria-label','Grille de 25 cases');
  const detail=el('section','bingo-detail');card.append(grid,detail);
  function open(pos){if(busy||pending)return;selection=pos;renderDetail();detail.scrollIntoView?.({behavior:'smooth',block:'nearest'})}
  b.cells.forEach((code,i)=>{
   const item=code===FREE?{label:'Case libre',icon:'★'}:data.items.get(b.theme).get(code),yes=p.marked.has(i+1);
   const tile=btn('',()=>open(i+1));tile.className='bingo-tile'+(yes?' found':'')+(code===FREE?' free':'');tile.setAttribute('aria-label',item.label+(yes?' · Validée':' · À trouver'));tile.append(el('span','bingo-icon',item.icon),el('span','bingo-name',item.label),el('span','bingo-check',yes?'✓':'＋'));grid.append(tile)
  });
  function renderDetail(){
   detail.replaceChildren();if(!selection){detail.append(el('p','hint','Touche une case pour consulter son objectif ou valider une découverte.'));return}
   const pos=selection,code=b.cells[pos-1];if(code===FREE){detail.append(el('p','','Case libre déjà validée, sans XP.'));return}
   const item=data.items.get(b.theme).get(code),mark=b.marks.find(m=>m.pos===pos);
   detail.append(el('h4','',item.icon+' '+item.label),el('p','hint',item.hint));
   if(mark){
    detail.append(el('p','','✓ '+mark.author+' · '+fmt(mark.seen_at)));
    if(mark.note)detail.append(el('p','',mark.note));if(mark.gps)detail.append(el('p','hint','GPS privé enregistré.'));
    if(mark.photo)detail.append(btn('Voir mon justificatif privé',async()=>{try{const r=await Auth.media('read',{id:mark.photo,thumbnail:true});if(!alive()||!detail.isConnected||selection!==pos)return;const img=el('img','plate-proof');img.alt='Justificatif privé';img.referrerPolicy='no-referrer';img.src=r.url;detail.append(img)}catch{if(alive())status.textContent='Photo indisponible.'}}));
    return;
   }
   if(b.archived_at)return;
   let position=null;
   const note=el('input');note.type='text';note.maxLength=250;note.placeholder='Anecdote facultative';
   const photo=select('Justificatif photo privé',[['','Sans photo'],...data.photos.map(x=>[x.id,'Photo du '+fmt(x.created_at)])]);
   const gpsStatus=el('p','hint','Sans position GPS.');
   const gps=btn('Ajouter ma position GPS privée',()=>{if(!navigator.geolocation){gpsStatus.textContent='GPS indisponible.';return}gps.disabled=true;navigator.geolocation.getCurrentPosition(r=>{if(!alive()||!detail.contains(gps))return;gps.disabled=false;try{position=coords(r);gpsStatus.textContent='Position privée ± '+Math.round(position.p_accuracy)+' m.'}catch{gpsStatus.textContent='Position non valide.'}},()=>{if(alive()){gps.disabled=false;gpsStatus.textContent='GPS refusé ou indisponible.'}},{timeout:10000,maximumAge:60000})});
   const remove=btn('Retirer le GPS',()=>{position=null;gpsStatus.textContent='Sans position GPS.'});
   const submit=btn('Valider la découverte',()=>{
    if(!pending){if(!confirm('Confirmer « '+item.label+' » ?'))return;pending={kind:'mark',args:{p_board:b.id,p_pos:pos,p_operation:crypto.randomUUID(),p_note:note.value,p_photo:photo.value||null,...(position||{})}}}
    if(pending.kind!=='mark')return;
    [note,photo,gps,remove].forEach(c=>c.disabled=true);submit.textContent='Réessayer la validation';cancel.hidden=false;
    void run('loulous_bingo_mark',pending.args,async r=>{lastCode=code;const msg=r.already?'Case déjà validée par un voyageur.':r.replayed?'Validation déjà confirmée.':'Découverte confirmée : +'+r.personal+' XP perso, +'+r.family+' XP famille'+(r.patterns?.length?' · '+r.patterns.map(patternName).join(', '):'')+'.';await load(msg)},[submit,cancel]);
   });
   const cancel=btn('Abandonner et actualiser',()=>{if(!busy){pending=null;modeSel.disabled=false;void load()}});cancel.hidden=true;
   detail.append(label('Anecdote',note),label('Photo déjà présente dans ma photothèque',photo),gps,remove,gpsStatus,submit,cancel);
  }
  renderDetail();
  if(lastCode){const matches=relatedBoards(data,b,lastCode);if(matches.length){const suggestions=el('div','games-card');suggestions.append(el('strong','','Cette découverte correspond aussi à :'));for(const m of matches)suggestions.append(btn(data.themes.get(m.board.theme).name+' · '+(m.board.scope==='family'?'Famille':'Moi'),()=>{if(!busy&&!pending){chosen=m.board.id;selection=m.pos;lastCode=null;draw()}}));suggestions.append(el('p','hint','Ouvre et confirme chaque case. Les points de découverte ne sont pas attribués deux fois.'));card.append(suggestions)}}
  if(b.mine&&!b.archived_at)card.append(btn('Archiver la grille',async()=>{if(busy||pending||!confirm('Archiver cette grille ? Les validations et points restent conservés.'))return;busy=true;try{await Auth.rpc('loulous_bingo_archive',{p_board:b.id});chosen=selection=null;showArchived=true;await load('Grille archivée.')}catch(e){if(alive())status.textContent=error(e)}finally{busy=false}}));
  card.append(el('p','hint','Défis à réaliser à l’arrêt, depuis des lieux autorisés. Ne manipule pas le téléphone en conduisant.'));body.append(card);
 }
 await load();
}
