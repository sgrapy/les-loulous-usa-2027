export const GAMES=Object.freeze([
 {code:'plates',icon:'▤',name:'Plaques d’immatriculation',description:'Collection des 50 États et plaques bonus.',release:'0.9.1'},
 {code:'bingo',icon:'▦',name:'Bingos américains',description:'Les découvertes sur la route et dans les villes.',release:'0.9.4'},
 {code:'photo',icon:'◉',name:'Défis photo et vidéo',description:'Les souvenirs créatifs de la famille.',release:'0.9.5'},
 {code:'quests',icon:'⌖',name:'Chasses aux trésors',description:'Missions, énigmes et aventures géographiques.',release:'0.9.6'},
 {code:'culture',icon:'✦',name:'Cinéma et culture',description:'Hollywood, Twilight et les inspirations réelles de Los Santos.',release:'0.9.7'},
 {code:'quiz',icon:'?',name:'Quiz américains',description:'Culture générale et connaissances des destinations.',release:'0.9.8'}
]);
export const LEVELS=Object.freeze(Array.from({length:20},(_,i)=>50*i*(i+1)));
export function progress(xp){
 if(!Number.isSafeInteger(xp)||xp<0)throw Error('GAME_INVALID');
 let i=LEVELS.findIndex(x=>x>xp)-1;if(i<0)i=LEVELS.length-1;
 const next=LEVELS[i+1]??null;
 return {level:i+1,xp,next,remaining:next===null?0:next-xp,percent:next===null?100:Math.floor(100*(xp-LEVELS[i])/(next-LEVELS[i]))};
}
export function normalizeDashboard(data){
 if(!data||!Array.isArray(data.games)||data.games.length!==GAMES.length||new Set(data.games.map(x=>x.code)).size!==GAMES.length||data.games.some(x=>!GAMES.some(g=>g.code===x.code)||typeof x.allowed!=='boolean'))throw Error('GAME_INVALID');
 return {games:GAMES.map(g=>({...g,allowed:data.games.find(x=>x.code===g.code).allowed})),personal:progress(data.xp),family:progress(data.family_xp),test:progress(data.test_xp)};
}
