import {progress,LEVELS} from './model.js?v=0.9.11';
export const TITLES=Object.freeze(['Apprenti voyageur','Éclaireur','Pionnier','Randonneur','Curieux du monde','Chasseur d’horizons','Aventurier','Cartographe','Explorateur','Globe-trotteur','Gardien des souvenirs','Étoile du désert','Aigle du Pacifique','Maître des routes','Compagnon des étoiles','Grand explorateur','Héros de l’Ouest','Légende du Pacifique','Ambassadeur des Loulous','Légende des Loulous']);
export const METRICS=Object.freeze({xp:'XP',games:'catégories de jeux explorées',plates:'États américains collectionnés',canada:'provinces et territoires canadiens collectionnés',bingo_items:'cases distinctes validées',bingo_lines:'lignes, colonnes ou diagonales récompensées',bingo_full:'grilles complètes récompensées',photo:'défis photo distincts réussis',video:'défis vidéo distincts réussis',golden:'défi Lumière dorée réussi',quest_steps:'étapes de quête récompensées',quests:'quêtes terminées',nohint:'quêtes terminées sans indice',culture:'lieux culturels découverts',twilight:'lieux Twilight découverts',gta:'lieux d’inspiration californienne découverts',hollywood:'lieux Hollywood découverts',cinema:'lieux cinéma découverts',quiz:'questions distinctes réussies',roadquiz:'questions Route 66 réussies',cities:'villes tamponnées',states:'États tamponnés',parks:'parcs tamponnés'});
export const STAMP_TYPES=Object.freeze({state:'États',city:'Villes',park:'Parcs',route:'Routes',quest:'Aventures',culture:'Cinéma et culture'});
const codeOk=s=>typeof s==='string'&&/^[a-z0-9-]{1,100}$/.test(s);
export function normalizeRewards(d,mode,scope){
 if(!d||d.mode!==mode||d.scope!==scope||!Array.isArray(d.rewards)||!Array.isArray(d.stamps))throw Error('GAME_INVALID');
 const p=progress(d.xp);
 for(const r of d.rewards){if(!codeOk(r.code)||typeof r.title!=='string'||!['badge','trophy'].includes(r.kind)||typeof r.unlocked!=='boolean'||typeof r.secret!=='boolean'||(r.secret&&!r.unlocked?(r.metric!==null||r.value!==null||r.target!==null):(!Object.hasOwn(METRICS,r.metric)||!Number.isSafeInteger(r.target)||r.target<1||!Number.isSafeInteger(r.value)||r.value<0||r.value>r.target||r.unlocked!==(r.value===r.target))))throw Error('GAME_INVALID')}
 for(const s of d.stamps){if(!codeOk(s.code)||typeof s.title!=='string'||!Object.hasOwn(STAMP_TYPES,s.kind)||typeof s.unlocked!=='boolean'||typeof s.manual!=='boolean'||typeof s.mine!=='boolean'||(s.at!==null&&!Number.isFinite(Date.parse(s.at))))throw Error('GAME_INVALID')}
 if(new Set(d.rewards.map(r=>r.code)).size!==d.rewards.length||new Set(d.stamps.map(r=>r.code)).size!==d.stamps.length)throw Error('GAME_INVALID');
 return {...d,progress:p,title:TITLES[p.level-1]};
}
export const levelList=()=>LEVELS.map((xp,i)=>({xp,level:i+1,title:TITLES[i]}));
export function artCode(r){return r.secret&&!r.unlocked?'secret':r.code}
