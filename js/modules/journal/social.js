import {Auth} from '../../services/auth.js?v=0.8.18';
import {create as el} from '../../utils/dom.js?v=0.8.18';
export const symbols=['❤️','👍','😂','😍','👏','🇺🇸','🥹','😮','🤩','✈️'];
export function choices(raw){
 const a=raw.split('\n').map(x=>x.trim()).filter(Boolean);
 return a.length>=2&&a.length<=8&&a.every(x=>x.length<=80)&&new Set(a.map(x=>x.toLowerCase())).size===a.length?a:null;
}
export function discussion(host,id){
 const root=el('details','social'),status=el('p'),body=el('div'),form=el('div'),mode=el('strong'),text=el('textarea');
 let busy=false,target=null,editing=false;
 const btn=(label,fn)=>{const b=el('button','btn outline',label);b.type='button';b.onclick=fn;return b};
 root.append(el('summary','',id?'Discussion et sondage':'Livre d’or des membres'),status);if(id)root.append(form,body);else root.append(body,form);
 status.role='status';text.maxLength=1500;text.placeholder=id?'Écrire un commentaire…':'Laisser un mot à la famille…';text.setAttribute('aria-label',text.placeholder);
 function reset(){mode.textContent='';target=null;editing=false;text.value=''}
 function compose(n,edit){
 if(text.value&&!confirm('Remplacer le message en cours ?'))return;
 target=n.id;editing=edit;mode.textContent=edit?'Modifier mon message':'Répondre à '+n.author;text.value=edit?n.text:'';text.focus();
 }
 form.append(mode,text,btn('Envoyer',()=>{if(text.value.trim())run(editing?'edit':'comment',{text:text.value.trim(),id:target})}),btn('Annuler',reset),btn('Actualiser',()=>run()));
 async function run(action='read',data={}){
 if(busy||!root.isConnected)return;busy=true;status.textContent='Chargement…';text.disabled=true;
 try{
 const x=await Auth.rpc('loulous_social',{p_post:id,p_action:action,p_data:data});
 if(!root.isConnected)return;
 if(['comment','edit'].includes(action))reset();
 status.textContent='';body.replaceChildren();
 const bar=el('div','social-bar');
 for(const icon of symbols){const r=x.reactions[icon];const b=btn(icon+' '+(r?.count||0),()=>run(r?.mine?'unreact':'react',{text:icon}));b.setAttribute('aria-pressed',String(!!r?.mine));bar.append(b)}
 body.append(bar);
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
 if(!n.mine)row.append(btn('Signaler',async()=>{if(!confirm('Signaler ce message à la modération ?'))return;try{await Auth.rpc('loulous_notices',{p_action:'report',p_data:{id:n.id}});status.textContent='Signalement transmis.'}catch{status.textContent='Signalement non confirmé.'}}));
 if(n.mine)row.append(btn('Modifier',()=>compose(n,true)));
 if(n.mine||x.moderator)row.append(btn('Supprimer',()=>{if(confirm('Supprimer définitivement le texte ?'))run('remove',{id:n.id})}));
 body.append(row);
 }
 }catch{body.replaceChildren();status.textContent='Échange indisponible. Vérifie les droits, la connexion et la migration v0.8.14. Actualise avant de réessayer.'}
 finally{busy=false;text.disabled=false}
 }
 let focusComment=false;
 if(id){
  const shortcuts=el('div','feed-actions');
  const open=comment=>{
   focusComment=comment;
   if(root.open){if(comment)text.focus();else body.querySelector('.social-bar button')?.focus()}
   else root.open=true;
  };
  shortcuts.append(btn('♡ Réagir',()=>open(false)),btn('Commenter',()=>open(true)));
  host.append(shortcuts);
  form.className='feed-compose';

 }
 host.append(root);
 root.ontoggle=async()=>{if(root.open){await run();if(root.open&&focusComment)text.focus();else if(root.open&&id)body.querySelector?.('.social-bar button')?.focus();focusComment=false}};
}
