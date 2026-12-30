import {create} from '../../utils/dom.js?v=0.8.10';
import {button,field,selectField} from '../../components/account-ui.js?v=0.8.10';
import {KINDS,COLORS,STYLES,newBlock,validateBlocks,plainBody,legacyBlocks,TEMPLATES,template,parseMarkdown,parseArticleJSON} from './blocks.js?v=0.8.10';
import {validateContent} from './model.js?v=0.8.10';

export function renderBlocks(host,blocks){
 for(const b of validateBlocks(blocks)){
  const wrap=create('div','journal-block-render');wrap.dataset.kind=b.kind;wrap.dataset.style=b.style;wrap.dataset.color=b.color;wrap.dataset.highlight=String(b.highlight);
  if(b.kind==='divider')wrap.append(create('hr'));
  else if(b.kind==='heading'||b.kind==='subheading')wrap.append(create(b.kind==='heading'?'h4':'h5','',b.text));
  else if(b.kind==='bullet'||b.kind==='numbered'){
   const list=create(b.kind==='bullet'?'ul':'ol');for(const line of b.text.split('\n').filter(Boolean))list.append(create('li','',line));wrap.append(list);
  }else if(b.kind==='table'){
   const table=create('table','journal-block-table');for(const [i,line] of b.text.split('\n').entries()){const tr=create('tr');for(const cell of line.split('|'))tr.append(create(i===0?'th':'td','',cell.trim()));table.append(tr)}wrap.append(table);
  }else if(b.kind==='link'){
   const a=create('a','',b.text);a.href=b.text;a.target='_blank';a.rel='noopener noreferrer';wrap.append(a);
  }else if(b.kind==='quote')wrap.append(create('blockquote','',b.text));
  else {
   if(b.kind==='anecdote'||b.kind==='fact')wrap.append(create('strong','',KINDS[b.kind]));
   wrap.append(create('p','journal-body',b.text));
  }host.append(wrap);
 }
}
export function createBlockEditor(original,onChange,meta,replaceMeta,report){
 const root=create('div','journal-block-editor'),tools=create('div','journal-actions'),area=create('div','journal-block-area'),preview=create('div','journal-preview'),count=create('p','journal-meta');
 let blocks=structuredClone(original.blocks||legacyBlocks(original.body)),undo=[],redo=[],dragIndex=null;
 function current(){const b=validateBlocks(blocks);return validateContent({...meta(),blocks:b,body:plainBody(b)})}
 function remember(){undo.push(structuredClone(blocks));if(undo.length>40)undo.shift();redo=[]}
 function updatePreview(){
  preview.replaceChildren(create('h3','','Aperçu de l’article'));
  try{const c=current();preview.append(create('h3','',c.title));if(c.city)preview.append(create('p','journal-meta',c.city));if(c.summary)preview.append(create('p','journal-summary',c.summary));renderBlocks(preview,c.blocks);const words=c.body.trim().split(/\s+/).filter(Boolean).length;count.textContent=words+' mots · '+Math.max(1,Math.ceil(words/200))+' min de lecture · '+Array.from(c.body).length+'/16 000 caractères'}
  catch{count.textContent='Complète le titre et les blocs pour valider l’aperçu.';try{renderBlocks(preview,blocks)}catch{}}
 }
 function changed(redraw=false){if(redraw)draw();else updatePreview();onChange()}
 const [lk,k]=selectField('Type de bloc',Object.entries(KINDS),'paragraph');
 const [lt,t]=selectField('Modèle de publication',Object.entries(TEMPLATES).map(([id,v])=>[id,v[0]]),'free');
 const [li,i]=selectField('Format importé',[['json','JSON Les Loulous'],['markdown','Markdown simple']],'json');
 const [ls,s]=field('Contenu à importer','textarea',{rows:5,placeholder:'Colle ton JSON ou Markdown ici'});
 const importPanel=create('details','journal-import');importPanel.append(create('summary','','Importer ou préparer un modèle'));
 const importPreview=create('div','journal-preview');let staged=null;
 const invalidate=()=>{staged=null;importPreview.replaceChildren();apply.disabled=true};
 const apply=button('Appliquer l’import à la saisie',()=>{if(!staged||!confirm('Remplacer les blocs et les champs de la saisie actuelle ?'))return;remember();blocks=structuredClone(staged.blocks);replaceMeta(staged);invalidate();changed(true)},'btn outline');apply.disabled=true;
 s.oninput=invalidate;i.onchange=invalidate;
 importPanel.append(lt,button('Appliquer le modèle',()=>{if(!confirm('Remplacer les blocs actuels par ce modèle ?'))return;const x=template(t.value);remember();blocks=x.blocks;replaceMeta({type:x.type});changed(true)},'btn outline'),li,ls,button('Prévisualiser l’import',()=>{
  try{const raw=i.value==='json'?parseArticleJSON(s.value):(()=>{const x=parseMarkdown(s.value);return {...meta(),title:x.title||meta().title,blocks:x.blocks,body:plainBody(x.blocks)}})();staged=validateContent(raw);importPreview.replaceChildren(create('h3','',staged.title),create('p','',staged.summary));renderBlocks(importPreview,staged.blocks);apply.disabled=false;report('Import valide ; rien n’a été enregistré.')}
  catch{invalidate();report('Import invalide : vérifie le format et les limites.')}
 },'btn outline'),apply,importPreview);
 const [lf,f]=field('Charger un fichier JSON ou Markdown','input',{type:'file',accept:'.json,.md,.markdown,.txt'});
 f.onchange=async()=>{const file=f.files?.[0];if(!file)return;if(file.size>100000){report('Fichier trop volumineux (100 Ko maximum).');return}try{s.value=await file.text();i.value=file.name.toLowerCase().endsWith('.json')?'json':'markdown';invalidate()}catch{report('Fichier illisible.')}};importPanel.append(lf);
 tools.append(lk,button('Ajouter un bloc',()=>{if(blocks.length>=60)return report('60 blocs maximum.');remember();blocks.push(newBlock(k.value));changed(true)},'btn outline'),button('Annuler les blocs',()=>{if(!undo.length)return;redo.push(structuredClone(blocks));blocks=undo.pop();changed(true)},'btn outline'),button('Rétablir les blocs',()=>{if(!redo.length)return;undo.push(structuredClone(blocks));blocks=redo.pop();changed(true)},'btn outline'));
 function draw(){
  area.replaceChildren();
  blocks.forEach((b,index)=>{
   const card=create('div','journal-edit-block');const handle=create('h4','journal-drag-handle',String(index+1)+' · '+KINDS[b.kind]);handle.draggable=true;handle.title='Glisser pour déplacer le bloc';handle.ondragstart=e=>{dragIndex=index;e.dataTransfer?.setData('text/plain',String(index));if(e.dataTransfer)e.dataTransfer.effectAllowed='move'};handle.ondragend=()=>dragIndex=null;card.ondragover=e=>{if(dragIndex!==null)e.preventDefault()};card.ondrop=e=>{if(dragIndex===null)return;e.preventDefault();const from=dragIndex;dragIndex=null;if(from===index)return;remember();const [moved]=blocks.splice(from,1);blocks.splice(index,0,moved);changed(true)};card.append(handle);
   const [label,txt]=field(index===0?'Texte':'Texte du bloc '+(index+1),'textarea',{rows:3,value:b.text,maxLength:16000});
   const [lst,st]=selectField('Mise en forme',Object.entries(STYLES),b.style),[lco,co]=selectField('Couleur',Object.entries(COLORS),b.color),[lh,h]=field('Surligner','input',{type:'checkbox',checked:b.highlight});
   if(b.kind!=='divider'){
    let editStarted=false;
    txt.oninput=()=>{if(!editStarted){remember();editStarted=true}b.text=txt.value;changed()};txt.onblur=()=>editStarted=false;
    if(b.kind==='table')card.append(create('p','hint','Une ligne par rangée ; sépare les colonnes par |.'));
    if(b.kind==='link')card.append(create('p','hint','URL HTTP(S) complète ; aucun lien automatique vers les fichiers privés.'));
    card.append(label,lst,lco,lh);st.onchange=()=>{remember();b.style=st.value;changed()};co.onchange=()=>{remember();b.color=co.value;changed()};h.onchange=()=>{remember();b.highlight=h.checked;changed()};
   }
   const controls=create('div','journal-actions');
   const up=button('Monter',()=>{if(index===0)return;remember();[blocks[index-1],blocks[index]]=[blocks[index],blocks[index-1]];changed(true)},'btn small outline');up.disabled=index===0;
   const down=button('Descendre',()=>{if(index===blocks.length-1)return;remember();[blocks[index+1],blocks[index]]=[blocks[index],blocks[index+1]];changed(true)},'btn small outline');down.disabled=index===blocks.length-1;
   controls.append(up,down,button('Dupliquer le bloc',()=>{if(blocks.length>=60)return report('60 blocs maximum.');remember();blocks.splice(index+1,0,structuredClone(b));changed(true)},'btn small outline'),button('Supprimer le bloc',()=>{remember();blocks.splice(index,1);changed(true)},'btn small outline'));card.append(controls);area.append(card);
  });updatePreview();
 }
 const exportButton=button('Préparer une copie JSON',()=>{try{const c=current();const {body,...rest}=c;const out=create('textarea','account-control');out.rows=7;out.readOnly=true;out.value=JSON.stringify({format:'loulous-article-v1',...rest},null,2);exportArea.replaceChildren(create('p','hint','Copie ce JSON pour conserver ou transférer ton brouillon. Il peut contenir des informations privées.'),out)}catch{report('Complète les champs avant de préparer la copie.')}},'btn outline');
 const exportArea=create('div');const [lv,v]=selectField('Largeur de l’aperçu',[['wide','Ordinateur'],['tablet','Tablette'],['phone','Smartphone']],'wide');v.onchange=()=>preview.dataset.width=v.value;root.append(importPanel,tools,area,count,lv,preview,exportButton,exportArea);
 draw();
 return {root,read:current,refresh:updatePreview};
}
