export const FREE='__free__';
export const PATTERNS=Object.freeze({
 ...Object.fromEntries(Array.from({length:5},(_,i)=>['row-'+(i+1),Array.from({length:5},(_,j)=>i*5+j+1)])),
 ...Object.fromEntries(Array.from({length:5},(_,i)=>['col-'+(i+1),Array.from({length:5},(_,j)=>j*5+i+1)])),
 'diag-1':[1,7,13,19,25],'diag-2':[5,9,13,17,21],corners:[1,5,21,25],full:Array.from({length:25},(_,i)=>i+1)
});
export function patternName(k){return k.startsWith('row-')?'Ligne '+k.slice(4):k.startsWith('col-')?'Colonne '+k.slice(4):({'diag-1':'Diagonale ↘','diag-2':'Diagonale ↙',corners:'Quatre coins',full:'Grille complète'})[k]||k}
export function boardProgress(board){
 const marked=new Set(board.marks.map(m=>m.pos));if(board.free_center)marked.add(13);
 const patterns=Object.keys(PATTERNS).filter(k=>PATTERNS[k].every(p=>marked.has(p)));
 return {marked,count:marked.size,patterns,complete:patterns.includes('full')};
}
export function normalizeBingo(data,mode){
 if(!data||!['themes','items','boards','photos'].every(k=>Array.isArray(data[k]))||!['xp','family_xp'].every(k=>Number.isSafeInteger(data[k])&&data[k]>=0))throw Error('GAME_INVALID');
 const themes=new Map(),items=new Map(),ids=new Set();
 for(const t of data.themes){if(!t||!['code','name','icon'].every(k=>typeof t[k]==='string')||themes.has(t.code))throw Error('GAME_INVALID');themes.set(t.code,t);items.set(t.code,new Map())}
 for(const i of data.items){const m=items.get(i?.theme);if(!m||!['code','label','icon','hint'].every(k=>typeof i[k]==='string')||i.code===FREE||m.has(i.code))throw Error('GAME_INVALID');m.set(i.code,i)}
 for(const b of data.boards){if(!b||typeof b.id!=='string'||ids.has(b.id)||b.mode!==mode||!['individual','family'].includes(b.scope)||!themes.has(b.theme)||typeof b.free_center!=='boolean'||typeof b.mine!=='boolean'||!Array.isArray(b.cells)||b.cells.length!==25||new Set(b.cells).size!==25||!Array.isArray(b.marks)||new Set(b.marks.map(m=>m.pos)).size!==b.marks.length)throw Error('GAME_INVALID');
  ids.add(b.id);
  if(b.cells.some((c,i)=>b.free_center&&i===12?c!==FREE:!items.get(b.theme).has(c))||b.marks.some(m=>!Number.isInteger(m.pos)||m.pos<1||m.pos>25||b.cells[m.pos-1]===FREE))throw Error('GAME_INVALID');
 }
 return {...data,themes,items};
}
export function relatedBoards(data,board,code){
 if(!code||code===FREE)return [];
 return data.boards.filter(b=>b.id!==board.id&&!b.archived_at&&b.cells.includes(code)&&!boardProgress(b).marked.has(b.cells.indexOf(code)+1)).map(b=>({board:b,pos:b.cells.indexOf(code)+1}));
}
