export const CATEGORIES=Object.freeze({geo:'Géographie et capitales',history:'Histoire et symboles',road:'Route 66',nature:'Parcs et paysages',cinema:'Cinéma, Twilight et GTA V',daily:'France / USA et anglais',dest:'Destinations du voyage'});
export const DIFFICULTIES=['Toutes','Facile','Moyen','Difficile','Légendaire'];
export const MODES={test:'Simulation (XP séparés)',real:'Voyage réel',training:'Entraînement sans XP'};
export const SCOPES={individual:'Individuel',family:'Famille · ensemble sur cet appareil'};
export function availability(catalog,category='',difficulty=0,destination=''){
 return catalog.filter(x=>(!category||x.category===category)&&(!difficulty||x.difficulty===difficulty)&&(!destination||x.destination===destination)).reduce((n,x)=>n+x.count,0)
}
export function normalizeCatalog(d){
 if(!d||!Array.isArray(d.catalog)||!Array.isArray(d.history)||d.catalog.some(x=>!Object.hasOwn(CATEGORIES,x.category)||!Number.isInteger(x.difficulty)||x.difficulty<1||x.difficulty>4||typeof x.destination!=='string'||!Number.isSafeInteger(x.count)||x.count<1))throw Error('GAME_INVALID');
 if(d.active)normalizeState(d.active);return d
}
export function normalizeState(s){
 if(!s||typeof s.id!=='string'||!Object.hasOwn(MODES,s.mode)||!Object.hasOwn(SCOPES,s.scope)||!Number.isInteger(s.total)||s.total<1||s.total>30||!Number.isInteger(s.position)||s.position<1||s.position>s.total||!Number.isInteger(s.score)||s.score<0||s.score>s.total||!Number.isInteger(s.answered)||s.answered<s.score||s.answered>s.total||![0,30,60].includes(s.seconds)||![s.personal,s.family].every(n=>Number.isSafeInteger(n)&&n>=0)||typeof s.finished!=='boolean'||typeof s.abandoned!=='boolean'||!Array.isArray(s.review))throw Error('GAME_INVALID');
 if(!s.abandoned&&(!s.question||typeof s.question.prompt!=='string'||!Array.isArray(s.question.options)||s.question.options.length!==4||s.question.options.some(x=>typeof x!=='string')||!Object.hasOwn(CATEGORIES,s.question.category)))throw Error('GAME_INVALID');
 if(s.correction&&(!Number.isInteger(s.correction.correct)||s.correction.correct<0||s.correction.correct>3||!Number.isInteger(s.correction.choice)||s.correction.choice< -1||s.correction.choice>3||typeof s.correction.explanation!=='string'||typeof s.correction.success!=='boolean'||typeof s.correction.expired!=='boolean'))throw Error('GAME_INVALID');
 return s
}
export const safeSource=url=>{try{return new URL(url).protocol==='https:'}catch{return false}};
export const pct=(score,total)=>Math.round(score*100/Math.max(1,total));
