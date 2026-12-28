export const KINDS=Object.freeze({paragraph:'Paragraphe',heading:'Titre',subheading:'Sous-titre',bullet:'Liste à puces',numbered:'Liste numérotée',quote:'Citation',anecdote:'Anecdote',fact:'Le savais-tu ?',divider:'Séparateur',table:'Tableau',link:'Lien externe'});
export const COLORS=Object.freeze({default:'Thème',accent:'Accent',muted:'Atténué'});
export const STYLES=Object.freeze({plain:'Normal',bold:'Gras',italic:'Italique',underline:'Souligné',strike:'Barré'});
export const newBlock=(kind='paragraph',text='')=>({kind,text,style:'plain',color:'default',highlight:false});
const fail=()=>{throw new Error('JOURNAL_INVALID')};
export function validateBlocks(value){
 if(!Array.isArray(value)||value.length>60)fail();
 return value.map(b=>{
  if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).length!==5||typeof b.kind!=='string'||!Object.hasOwn(KINDS,b.kind)||typeof b.style!=='string'||!Object.hasOwn(STYLES,b.style)||typeof b.color!=='string'||!Object.hasOwn(COLORS,b.color)||typeof b.highlight!=='boolean'||typeof b.text!=='string'||Array.from(b.text).length>16000)fail();
  const text=b.text.trim();
  if(b.kind==='divider'&&text||b.kind==='link'&&!/^https?:\/\/[A-Za-z0-9][A-Za-z0-9.\-]*(?::[0-9]{1,5})?(?:[/?#][^\s<>"'\\]*)?$/.test(text))fail();
  return {kind:b.kind,text,style:b.style,color:b.color,highlight:b.highlight};
 });
}
export const plainBody=blocks=>blocks.map(b=>b.text).filter(Boolean).join('\n\n');
export const legacyBlocks=body=>body?[newBlock('paragraph',body)]:[newBlock()];
export const TEMPLATES=Object.freeze({
 free:['Article libre','article',[]],express:['Publication express','express',[]],daily:['Résumé de la journée','daily',['Notre journée','Le meilleur moment','Ce que nous retenons']],city:['Découverte d’une ville','discovery',['Premières impressions','À découvrir','Anecdote']],monument:['Monument','discovery',['La visite','Le savais-tu ?']],park:['Parc national','discovery',['Paysages','Rencontres et découvertes']],road:['Journée sur la route','article',['Le départ','Sur la route','L’arrivée']],arrival:['Arrivée à destination','express',['Premières impressions']],lodging:['Hébergement','article',['Nos impressions','À retenir (sans adresse ni référence privée)']],food:['Découverte culinaire','discovery',['Au menu','Notre avis']],odd:['Moment insolite','unusual',['Notre découverte']],history:['Anecdote historique','anecdote',['Histoire','Le savais-tu ?']],gta:['Ambiance GTA V','discovery',['Le lieu','Notre découverte']],twilight:['Ambiance Twilight','discovery',['Le lieu','Notre découverte']],golden:['Golden hour','golden',['Le lieu','La lumière']],favorite:['Coup de cœur','favorite',['Pourquoi ce coup de cœur ?']],comparison:['France / USA','comparison',['En France','Aux États-Unis','Notre impression']],end:['Bilan du voyage','retrospective',['Les moments marquants','Nos coups de cœur','Nos souvenirs']]
});
export function template(key){
 const t=TEMPLATES[key];if(!t)fail();
 return {type:t[1],blocks:t[2].length?t[2].flatMap(s=>[newBlock('heading',s),newBlock()]):[newBlock()]};
}
export function parseMarkdown(value){
 if(typeof value!=='string'||value.length>24000)fail();
 const lines=value.replace(/\r\n?/g,'\n').split('\n');let title='',blocks=[],pending=[],mode='paragraph';
 const flush=()=>{if(pending.length){blocks.push(newBlock(mode,pending.join('\n')));pending=[]}};
 for(const line of lines){
  if(!line.trim()){flush();continue}
  let m=line.match(/^(#{1,6})\s+(.+)$/);
  if(m){flush();if(!title&&m[1]==='#'&&!blocks.length)title=m[2];else blocks.push(newBlock(m[1].length<3?'heading':'subheading',m[2]));continue}
  if(/^\s*(?:---+|\*\*\*+)\s*$/.test(line)){flush();blocks.push(newBlock('divider'));continue}
  const marks=line.match(/^\s*(- |\* |\d+\. |> )(.+)$/);
  const k=marks?(marks[1]==='> '?'quote':/\d/.test(marks[1])?'numbered':'bullet'):'paragraph';
  if(k!==mode)flush();mode=k;pending.push(marks?marks[2]:line);
 }
 flush();return {title,blocks:validateBlocks(blocks.length?blocks:[newBlock()])};
}
export function parseArticleJSON(value){
 if(typeof value!=='string'||value.length>90000)fail();
 let data;try{data=JSON.parse(value)}catch{fail()}
 if(!data||data.format!=='loulous-article-v1'||!Object.keys(data).every(k=>['format','type','title','summary','city','blocks'].includes(k))||typeof data.title!=='string'||typeof data.type!=='string'||typeof data.summary!=='string'||typeof data.city!=='string')fail();
 const blocks=validateBlocks(data.blocks);return {type:data.type,title:data.title,summary:data.summary,city:data.city,body:plainBody(blocks),blocks};
}
