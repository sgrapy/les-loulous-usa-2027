import {Auth} from '../../services/auth.js?v=0.8.30';
import {create as el} from '../../utils/dom.js?v=0.8.30';
import {symbols,reactionButton,reactionCount} from './reactions.js?v=0.8.30';
export {symbols};
export function choices(raw){
 const a=raw.split('\n').map(x=>x.trim()).filter(Boolean);
 return a.length>=2&&a.length<=8&&a.every(x=>x.length<=80)&&new Set(a.map(x=>x.toLowerCase())).size===a.length?a:null;
}
export function reactionSummary(reactions){
 return symbols.map(icon=>({icon,count:Number(reactions?.[icon]?.count)||0})).filter(x=>x.count>0);
}
const pending=[];let ongoing=0;
function queueRead(fn){
 pending.push(fn);pumpReads();
}
function pumpReads(){
 while(ongoing<4&&pending.length){
  ongoing++;
  Promise.resolve().then(pending.shift()).finally(()=>{ongoing--;pumpReads()});
 }
}
export function discussion(host,id){
 const root=el(id?'section':'details','social'),status=el('p'),body=el('div'),form=el('div'),mode=el('strong'),text=el('textarea');
 let busy=false,target=null,editing=false;
 const btn=(label,fn)=>{const b=el('button','btn outline',label);b.type='button';b.onclick=fn;return b};
 const totals=el('div','reaction-counts'),picker=el('div','social-bar reaction-picker'),shortcuts=el('div','feed-actions');
 totals.hidden=true;picker.hidden=true;form.hidden=!!id;
 if(!id)root.append(el('summary','','Livre d’or des membres'));
 if(id){root.append(totals,shortcuts,picker,status,body,form);}
 else root.append(status,totals,body,form);
 status.role='status';text.maxLength=1500;text.placeholder=id?'Écrire un commentaire…':'Laisser un mot à la famille…';text.setAttribute('aria-label',text.placeholder);
 function reset(){mode.textContent='';target=null;editing=false;text.value='';if(id){form.hidden=true;form.classList.remove('editing-comment')}}
 function compose(n,edit){
 if(text.value&&!confirm('Remplacer le message en cours ?'))return;
 if(id){form.hidden=false;form.classList.add('editing-comment')}target=n.id;editing=edit;mode.textContent=edit?'Modifier mon message':'Répondre à '+n.author;text.value=edit?n.text:'';text.focus();
 }
 form.append(mode,text,btn('Envoyer',()=>{if(text.value.trim())run(editing?'edit':'comment',{text:text.value.trim(),id:target})}),btn('Annuler',reset),btn('Actualiser',()=>run()));
 async function run(action='read',data={}){
 if(busy||!root.isConnected)return;busy=true;status.textContent='Chargement…';text.disabled=true;
 try{
 const x=await Auth.rpc('loulous_social_with_comments',{p_post:id,p_action:action,p_data:data});
 if(!root.isConnected)return;
 if(['comment','edit'].includes(action))reset();
 status.textContent='';body.replaceChildren();
 const bar=id?picker:el('div','social-bar');
 bar.replaceChildren();
 const summary=reactionSummary(x.reactions);
 totals.replaceChildren(...summary.map(({icon,count})=>reactionCount(icon,count,x.reactions?.[icon]?.people)));
 totals.hidden=!summary.length;
 for(const icon of symbols){const r=x.reactions?.[icon];const b=btn('',()=>run(r?.mine?'unreact':'react',{text:icon}));bar.append(reactionButton(b,icon,r?.mine))}
 if(!id)body.append(bar);
 const p=x.poll;
 if(p){
 const box=el('section','social-note');box.append(el('strong','',p.question),el('p','',p.closed?'Vote clos':'Clôture le '+new Date(p.until).toLocaleString('fr-FR')));
 p.options.forEach((v,i)=>{const b=btn(v+' · '+(p.counts?.[i+1]||0),()=>run('vote',{choice:i+1}));b.disabled=p.closed;b.setAttribute('aria-pressed',String(p.mine===i+1));box.append(b)});
 if(x.moderator&&!p.closed)box.append(btn('Clore le vote',()=>{if(confirm('Clore définitivement ce sondage ?'))run('close')}));
 body.append(box);
 }else if(x.canPoll){
 const create=el('details'),q=el('input'),options=el('textarea'),days=el('input');
 q.placeholder='Question';q.maxLength=200;options.placeholder='Une réponse par ligne (2 à 8)';days.type='number';days.min=1;days.max=30;days.value=7;
 create.append(el('summary','','Créer un sondage'),q,options,el('span','','Durée en jours'),days,btn('Publier le sondage',()=>{
 const a=choices(options.value);if(!a||!q.value.trim()||!days.value||!days.checkValidity()){status.textContent='Question, 2 à 8 choix distincts de 80 caractères maximum et durée de 1 à 30 jours requises.';return}
 if(confirm('Publier ce sondage à choix unique ?'))run('poll',{options:a,text:q.value.trim(),days:Number(days.value)})
 }));body.append(create);
 }
 body.append(el('h4','',x.notes.length+' message(s)'));
 const byId=new Map(x.notes.map(n=>[n.id,n]));
 for(const n of x.notes){
 const row=el('article','social-note'),parent=byId.get(n.parent);
 if(n.parent)row.append(el('small','',parent?'↳ '+parent.author+' · '+parent.text.slice(0,90):'↳ Message supprimé'));
 row.append(el('strong','',n.author+' · '+new Date(n.time).toLocaleString('fr-FR')+(n.edited?' · modifié':'')),el('p','',n.text),btn('Répondre',()=>compose(n,false)));
 const noteCounts=x.note_reactions?.[n.id]||{},noteTotal=el('div','reaction-counts');
 const notePicker=el('div','social-bar reaction-picker');notePicker.hidden=true;
 const reactNote=btn('♡ Réagir',()=>{
  notePicker.hidden=!notePicker.hidden;notePicker.classList.toggle('reaction-open',!notePicker.hidden);
  reactNote.setAttribute('aria-expanded',String(!notePicker.hidden));
 });
 reactNote.setAttribute('aria-expanded','false');
 const nSummary=reactionSummary(noteCounts);noteTotal.hidden=!nSummary.length;
 noteTotal.append(...nSummary.map(({icon,count})=>reactionCount(icon,count,noteCounts[icon]?.people)));
 for(const icon of symbols){
  const r=noteCounts[icon],b=btn('',()=>run(r?.mine?'note_unreact':'note_react',{id:n.id,text:icon}));
  notePicker.append(reactionButton(b,icon,r?.mine,'Réagir au commentaire'));
 }
 row.append(noteTotal,reactNote,notePicker);
 if(!n.mine)row.append(btn('Signaler',async()=>{if(!confirm('Signaler ce message à la modération ?'))return;try{await Auth.rpc('loulous_notices',{p_action:'report',p_data:{id:n.id}});status.textContent='Signalement transmis.'}catch{status.textContent='Signalement non confirmé.'}}));
 if(n.mine)row.append(btn('Modifier',()=>compose(n,true)));
 if(n.mine||x.moderator)row.append(btn('Supprimer',()=>{if(confirm('Supprimer définitivement le texte ?'))run('remove',{id:n.id})}));
 body.append(row);
 }
 }catch{body.replaceChildren();status.textContent='Échange indisponible. Vérifie les droits, la connexion et la migration v0.8.14. Actualise avant de réessayer.'}
 finally{busy=false;text.disabled=false}
 }
 if(id){
  const react=btn('♡ Réagir',()=>{
   picker.hidden=!picker.hidden;picker.classList.toggle('reaction-open',!picker.hidden);
   react.setAttribute('aria-expanded',String(!picker.hidden));
   if(!picker.hidden)picker.querySelector?.('button')?.focus();
  });
  react.setAttribute('aria-expanded','false');
  shortcuts.append(react,btn('Commenter',()=>{form.hidden=false;form.classList.add('editing-comment');text.focus()}));
  form.className='feed-compose';
 }
 host.append(root);
 if(id)queueRead(()=>run());
 else root.ontoggle=()=>{if(root.open)void run()};
}
