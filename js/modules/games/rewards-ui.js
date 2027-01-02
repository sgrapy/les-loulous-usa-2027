import {Auth} from '../../services/auth.js?v=0.9.10';
import {create as el} from '../../utils/dom.js?v=0.9.10';
import {CONFIG} from '../../config.js?v=0.9.10';
import {normalizeRewards,levelList,METRICS,STAMP_TYPES,artCode} from './rewards-model.js?v=0.9.10';
let dispose=()=>{};
export function disposeRewards(){dispose();dispose=()=>{}}
const btn=(t,f)=>{const b=el('button','btn outline',t);b.type='button';b.onclick=f;return b};
const select=(label,choices,value)=>{const s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of choices){const o=el('option','',t);o.value=v;s.append(o)}s.value=value;return s};
const image=(code,locked)=>{const i=el('img',locked?'reward-art locked':'reward-art');i.src=new URL('../../../assets/rewards/'+code+'.png?v=0.9.10',import.meta.url).href;i.alt='';i.loading='lazy';i.width=160;i.height=160;return i};
const count=(rows)=>rows.filter(r=>r.unlocked).length+' / '+rows.length;
const bar=(value,max,label)=>{const p=el('progress');p.value=value;p.max=max;p.setAttribute('aria-label',label);return p};
export async function renderRewards(root,{current,back,mode:initialMode}){
 disposeRewards();let closed=false,seq=0,busy=false,data=null,mode=initialMode||(Date.now()<Date.parse(CONFIG.departure)?'test':'real'),scope='individual',tab='badge',filter='all',query='';
 const panel=el('section','rewards-panel'),status=el('p','hint'),body=el('div','rewards-body'),controls=el('div','rewards-controls');
 const alive=()=>!closed&&current()&&panel.isConnected;
 dispose=()=>{closed=true;seq++};
 const modeSelect=select('Mode des récompenses',[['test','Simulation'],['real','Voyage réel']],mode),scopeSelect=select('Collection',[['individual','Mon exploration'],['family','Les Loulous · Famille']],scope);
 const switchMode=()=>{mode=modeSelect.value;scope=scopeSelect.value;void load()};
 modeSelect.onchange=switchMode;scopeSelect.onchange=switchMode;controls.append(modeSelect,scopeSelect,btn('Actualiser',()=>{if(!busy)void load()}));
 status.setAttribute('role','status');panel.append(btn('← Jeux et défis',()=>{if(!busy){disposeRewards();back()}}),el('h2','','Récompenses et passeport'),controls,status,body);root.replaceChildren(panel);
 async function load(){
  const n=++seq;busy=true;modeSelect.disabled=scopeSelect.disabled=true;status.textContent='Chargement des collections…';body.replaceChildren();
  try{const r=normalizeRewards(await Auth.rpc('loulous_games_rewards_read',{p_mode:mode,p_scope:scope}),mode,scope);if(!alive()||n!==seq)return;data=r;busy=false;modeSelect.disabled=scopeSelect.disabled=false;status.textContent=mode==='test'?'Simulation : aucun effet sur le voyage réel.':'Voyage réel · récompenses calculées sur les résultats confirmés.';draw()}
  catch(e){if(alive()&&n===seq){busy=false;modeSelect.disabled=scopeSelect.disabled=false;status.textContent='Collection indisponible. Vérifie le réseau, tes droits et la migration 0.9.10.';body.replaceChildren(btn('Réessayer',load))}}
 }
 async function claim(s,remove=false){
  if(busy||!alive()||!confirm(remove?'Retirer ton tampon « '+s.title+' » ? Les déclarations des autres voyageurs restent conservées.':'Confirmer '+s.title+' comme visité '+(mode==='test'?'en simulation':'pendant le voyage réel')+' ? Le tampon sera aussi visible dans le passeport familial. Aucun XP attribué.'))return;
  busy=true;modeSelect.disabled=scopeSelect.disabled=true;const n=++seq;status.textContent='Enregistrement du tampon…';
  try{await Auth.rpc(remove?'loulous_passport_unclaim':'loulous_passport_claim',{p_mode:mode,p_code:s.code});if(alive()&&n===seq)await load()}
  catch(e){if(alive()&&n===seq){busy=false;modeSelect.disabled=scopeSelect.disabled=false;status.textContent='Tampon non confirmé. Actualise ou réessaie sans risque de doublon.'}}
 }
 function draw(){
  if(!data||!alive())return;
  const p=data.progress,hero=el('article','games-card reward-hero');hero.append(el('span','hint',scope==='family'?'Les Loulous aux USA':'Mon profil explorateur'),el('h3','',data.title),el('strong','games-level','Niveau '+p.level+' / 20 · '+p.xp+' XP'),bar(p.percent,100,'Progression vers le niveau suivant'),el('p','hint',p.next===null?'Niveau maximum':p.remaining+' XP avant le niveau suivant'));
  const tabs=el('div','rewards-controls');for(const [v,t] of [['badge','Badges · '+count(data.rewards.filter(r=>r.kind==='badge'))],['trophy','Trophées · '+count(data.rewards.filter(r=>r.kind==='trophy'))],['stamp','Passeport · '+count(data.stamps)],['level','20 niveaux']]){const b=btn(t,()=>{tab=v;filter='all';query='';draw()});b.setAttribute('aria-pressed',String(tab===v));tabs.append(b)}
  body.replaceChildren(hero,tabs);
  if(tab==='level'){const list=el('div','games-grid');for(const l of levelList()){const c=el('article','games-card');c.append(el('strong','','Niveau '+l.level+' · '+l.title),el('p','hint',l.xp+' XP · '+(p.level>=l.level?'Atteint':'À débloquer')));list.append(c)}body.append(list);return}
  const toolbar=el('div','rewards-controls'),f=select('Filtrer les récompenses',[['all','Toutes'],['unlocked','Obtenues'],['locked','À débloquer']],filter),search=el('input');search.type='search';search.placeholder='Rechercher…';search.setAttribute('aria-label','Rechercher une récompense');search.value=query;
  const grid=el('div','rewards-grid');
  function renderCards(){
   grid.replaceChildren();
   const rows=(tab==='stamp'?data.stamps:data.rewards.filter(r=>r.kind===tab)).filter(r=>(filter==='all'||r.unlocked===(filter==='unlocked'))&&r.title.toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr')));
   for(const r of rows){
    const c=el('article','games-card reward-card');c.append(image(tab==='stamp'?r.code:artCode(r),!r.unlocked),el('strong','',r.title),el('span','hint',tab==='stamp'?STAMP_TYPES[r.kind]:r.kind==='trophy'?r.tier:r.secret&&!r.unlocked?'Secret':'Badge'));
    c.append(el('span','reward-state',r.unlocked?'Obtenu':'À débloquer'));
    if(tab==='stamp'){
      if(r.at)c.append(el('p','hint','Enregistré le '+new Date(r.at).toLocaleDateString('fr-FR')));
      if(r.manual){if(!r.mine&&!r.unlocked||!r.mine&&scope==='family')c.append(btn('Tamponner ma visite',()=>claim(r)));if(r.mine)c.append(btn('Retirer mon tampon',()=>claim(r,true)))}
      else c.append(el('p','hint',r.kind==='quest'?'Terminer l’aventure correspondante':'Découvrir 3 lieux de cet univers'));
    }else if(r.metric){c.append(el('p','hint',r.target+' '+METRICS[r.metric]),bar(r.value,r.target,'Progression '+r.title),el('p','hint',r.value+' / '+r.target))}else c.append(el('p','hint','Condition cachée jusqu’au déblocage.'));
    grid.append(c)
   }
   if(!rows.length)grid.append(el('p','hint','Aucune récompense pour ce filtre.'));
  }
  f.onchange=()=>{filter=f.value;renderCards()};search.oninput=()=>{query=search.value;renderCards()};toolbar.append(f,search);body.append(toolbar);
  if(tab==='stamp')body.append(el('p','hint','Les visites sont déclaratives, sans GPS ni XP. Une ville ou un parc débloque également son État. Les aventures et collections cinéma se tamponnent automatiquement.'));
  body.append(grid);renderCards();
 }
 await load()
}
