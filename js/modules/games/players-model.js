import {GAMES,progress} from './model.js?v=0.9.12';
import {TITLES} from './rewards-model.js?v=0.9.12';
export const EMBLEMS=Object.freeze({compass:'🧭',mountain:'⛰️',cactus:'🌵',star:'⭐',camera:'📷',road:'🛣️'});
export const GAME_NAMES=Object.freeze({all:'Tous les jeux',...Object.fromEntries(GAMES.map(g=>[g.code,g.name]))});
const validInt=n=>Number.isSafeInteger(n)&&n>=0;
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const validGame=s=>Object.hasOwn(GAME_NAMES,s);
const emblem=s=>Object.hasOwn(EMBLEMS,s);
const uid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
function summary(s){
 if(!s||!validInt(s.xp)||!validInt(s.awards)||!Array.isArray(s.categories)||!Array.isArray(s.days)||!s.records||!['xp_day','awards_day','plates_day'].every(k=>validInt(s.records[k])))throw Error('GAME_INVALID');
 if(s.categories.some(c=>!validGame(c.game)||!validInt(c.xp)||!validInt(c.awards))||s.days.some(d=>!date(d.day)||!validInt(d.xp)||!validInt(d.awards)))throw Error('GAME_INVALID');
 const p=progress(s.xp);return {...s,level:p.level,title:TITLES[p.level-1],percent:p.percent,remaining:p.remaining};
}
export function normalizePlayers(d,mode,period,game,metric='xp'){
 if(!d||d.mode!==mode||d.period!==period||d.game!==game||d.metric!==metric||!date(d.today)||!Array.isArray(d.games)||d.games.some(g=>!validGame(g)||g==='all')||!d.prefs||typeof d.prefs.nickname!=='string'||!emblem(d.prefs.emblem)||typeof d.prefs.share_profile!=='boolean'||!Array.isArray(d.prefs.rank_games)||d.prefs.rank_games.some(g=>!validGame(g)))throw Error('GAME_INVALID');
 if(!['profiles','ranking','teams','goals'].every(k=>Array.isArray(d[k])))throw Error('GAME_INVALID');
 if(d.profiles.some(p=>typeof p.name!=='string'||!emblem(p.emblem))||d.ranking.some(r=>typeof r.name!=='string'||!emblem(r.emblem)||!validInt(r.score)||!validInt(r.rank)||r.rank<1||typeof r.mine!=='boolean'))throw Error('GAME_INVALID');
 if(d.teams.some(t=>!uid(t.id)||typeof t.name!=='string'||!validGame(t.game)||!emblem(t.emblem)||![2,3,4].includes(t.capacity)||!validInt(t.count)||t.count>t.capacity||!Array.isArray(t.members)||t.members.some(n=>typeof n!=='string')||!(t.xp===null||validInt(t.xp))||!['archived','owner','mine'].every(k=>typeof t[k]==='boolean')))throw Error('GAME_INVALID');
 if(d.goals.some(g=>!uid(g.id)||typeof g.title!=='string'||!['individual','family'].includes(g.scope)||!validGame(g.game)||!['xp','awards'].includes(g.metric)||!validInt(g.target)||g.target<1||!validInt(g.value)||!date(g.starts)||!date(g.ends)||g.starts>g.ends||typeof g.mine!=='boolean'||typeof g.archived!=='boolean'))throw Error('GAME_INVALID');
 return {...d,mine:summary(d.mine),family:summary(d.family),profiles:d.profiles.map(p=>({...p,summary:summary(p.summary)}))};
}
export const goalPercent=g=>Math.min(100,Math.floor(g.value/g.target*100));
export function goalStatus(g,today){return g.archived?'Archivé':g.value>=g.target?'Objectif atteint':today<g.starts?'À venir':today>g.ends?'Terminé':'En cours'}
export function addDays(day,n){if(!date(day)||!Number.isInteger(n))throw Error('GAME_INVALID');const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
export function suggestions(data,scope='family'){
 const s=scope==='family'?data.family:data.mine;
 const choices=s.categories.slice().sort((a,b)=>a.awards-b.awards);
 const game=choices[0]?.game||'all';
 return [{title:'Une journée d’exploration',scope,game:'all',metric:'xp',target:100,starts:data.today,ends:data.today},{title:'Découvertes : '+GAME_NAMES[game],scope,game,metric:'awards',target:3,starts:data.today,ends:addDays(data.today,6)},{title:'Un élan collectif',scope,game:'all',metric:'xp',target:500,starts:data.today,ends:addDays(data.today,6)}];
}
