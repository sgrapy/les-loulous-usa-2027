import {SCHEMAS} from './studio-schema.js?v=0.9.11';
export {SCHEMAS};
export const KINDS={plates:'Plaques · barème',bingo:'Bingos',photo:'Défis photo / vidéo / audio',quests:'Chasses aux trésors',culture:'Cinéma et lieux',quiz:'Questions de quiz',rewards:'Récompenses · seuils'};
export const SCOPES={all:'Tous les jeux',plates:'Plaques',bingo:'Bingos',photo:'Défis médias',quests:'Quêtes',culture:'Cinéma',quiz:'Quiz'};
export function blank(kind){return Object.fromEntries(Object.entries(SCHEMAS[kind]).map(([k,s])=>[k,structuredClone(s[1])]))}
export function csvRows(s){
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(c==='"'){if(s[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else cell+=c;continue}
 if(c===','||c==='\n'||c==='\r'){row.push(cell);cell='';closed=false;if(c!==','){rows.push(row);row=[];if(c==='\r'&&s[i+1]==='\n')i++}continue}
 if(closed)throw Error('CSV_SYNTAX');if(c==='"'){if(cell)throw Error('CSV_SYNTAX');quoted=true}else cell+=c}
 if(quoted)throw Error('CSV_SYNTAX');if(row.length||cell||closed)rows.push([...row,cell]);return rows.filter(r=>r.some(x=>x!==''));
}
export function fieldValue(s,v){const type=s[0];if(type==='array')return JSON.parse(v);if(type==='bool'){if(v!=='true'&&v!=='false')throw Error('BOOL');return v==='true'}if(type==='number'||type==='nullableint'||type==='nullableurl'){if(v==='')return null}if(['number','int','nullableint'].includes(type)){if(v.trim()===''||!Number.isFinite(Number(v)))throw Error('NUMBER');return Number(v)}return v}
export function checkRows(kind,rows){
 const schema=SCHEMAS[kind];if(!schema||!Array.isArray(rows)||rows.length<1||rows.length>100)throw Error('1 à 100 contenus par lot.');
 const keys=Object.keys(schema),codes=new Set();
 rows.forEach((r,i)=>{
  if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==keys.length||keys.some(k=>!Object.hasOwn(r,k)))throw Error('Ligne '+(i+1)+' : champs incomplets ou inconnus.');
  if(typeof r.code!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(r.code)||codes.has(r.code))throw Error('Ligne '+(i+1)+' : code invalide ou dupliqué.');codes.add(r.code);
  for(const [k,s] of Object.entries(schema)){const v=r[k],t=s[0];let ok=false;
   if(t==='enum')ok=s[2].includes(v);else if(t==='array')ok=Array.isArray(v);else if(t==='bool')ok=typeof v==='boolean';else if(t==='int'||t==='nullableint'||t==='number')ok=(v===null&&t!=='int')||(typeof v==='number'&&Number.isFinite(v)&&(t==='number'||Number.isInteger(v))&&v>=s[2]&&v<=s[3]);else ok=(v===null&&t==='nullableurl')||(typeof v==='string'&&v.length<=s[2]&&(!t.includes('url')||/^https:\/\/\S+$/.test(v)));
   if(!ok)throw Error('Ligne '+(i+1)+' : champ '+k+' invalide.');
  }
 });if(new TextEncoder().encode(JSON.stringify(rows)).length>450000)throw Error('Lot trop volumineux.');return rows;
}
export function parseImport(kind,source,format='json'){
 if(typeof source!=='string'||source.length>500000)throw Error('Fichier trop volumineux.');
 const s=source.replace(/^\uFEFF/,'');let rows;
 if(format==='json'){const value=JSON.parse(s);if(Array.isArray(value))rows=value;else if(value?.version===1&&value.kind===kind)rows=value.rows;else throw Error('Format JSON v1 ou tableau attendu.')}
 else{const [head,...lines]=csvRows(s);if(!head||new Set(head).size!==head.length||head.length!==Object.keys(SCHEMAS[kind]).length||head.some(k=>!Object.hasOwn(SCHEMAS[kind],k)))throw Error('En-têtes CSV invalides.');rows=lines.map((r,i)=>{if(r.length!==head.length)throw Error('Ligne CSV '+(i+2)+' : colonnes invalides.');return Object.fromEntries(head.map((k,j)=>[k,fieldValue(SCHEMAS[kind][k],r[j])]))})}
 return checkRows(kind,rows);
}
