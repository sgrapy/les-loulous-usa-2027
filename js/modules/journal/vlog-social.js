import {Auth} from '../../services/auth.js?v=0.8.32';
import {create as el} from '../../utils/dom.js?v=0.8.32';
import {reactionSummary} from './social.js?v=0.8.32';
import {symbols,reactionButton,reactionCount} from './reactions.js?v=0.8.32';
const btn=(label,fn)=>{const b=el('button','btn outline',label);b.type='button';b.onclick=fn;return b};
export function vlogDiscussion(host,episode,live){
 const root=el('section','vlog-discussion'),counts=el('div','reaction-counts'),actions=el('div','media-controls'),picker=el('div','social-bar reaction-picker'),messages=el('div'),form=el('div'),status=el('p','hint'),text=el('textarea');
 let pending=false,canComment=false,edit=null;
 text.maxLength=1500;text.placeholder='Écrire un commentaire…';text.setAttribute('aria-label','Commentaire du vlog');status.setAttribute('role','status');
 picker.hidden=form.hidden=true;counts.hidden=true;
 const react=btn('♡ Réagir',()=>{picker.hidden=!picker.hidden;react.setAttribute('aria-expanded',String(!picker.hidden))});react.setAttribute('aria-expanded','false');
 const comment=btn('Commenter',()=>{if(canComment){form.hidden=false;text.focus()}}),send=btn('Envoyer',()=>{if(text.value.trim())void run(edit?'edit':'comment',{text:text.value.trim(),id:edit})});
 function reset(){edit=null;text.value='';form.hidden=true;send.textContent='Envoyer'}
 actions.append(react,comment,btn('Actualiser',()=>void run()));form.append(text,send,btn('Annuler',reset));root.append(counts,actions,picker,status,messages,form);host.append(root);
 const valid=()=>live()&&root.isConnected;
 async function run(action='read',data={}){
 if(pending||!valid())return;pending=true;text.disabled=true;send.disabled=true;
 try{const x=await Auth.rpc('loulous_vlog_social',{p_episode:episode,p_action:action,p_data:data});if(!valid())return;
 status.textContent='';canComment=x.can_comment===true;comment.hidden=!canComment;react.hidden=!x.can_react;if(!x.can_react)picker.hidden=true;if(!canComment)form.hidden=true;
 if(action==='comment'||action==='edit')reset();
 const summary=reactionSummary(x.reactions);counts.hidden=!summary.length;counts.replaceChildren(...summary.map(v=>reactionCount(v.icon,v.count,x.reactions?.[v.icon]?.people)));
 picker.replaceChildren(...symbols.map(symbol=>{const mine=!!x.reactions?.[symbol]?.mine;const b=btn('',()=>void run(mine?'unreact':'react',{symbol}));return reactionButton(b,symbol,mine)}));
 messages.replaceChildren(el('strong','',(x.comments||[]).length+' commentaire(s)'));
 for(const n of x.comments||[]){const row=el('article','social-note');row.append(el('strong','',n.author+' · '+new Date(n.time).toLocaleString('fr-FR')+(n.edited?' · modifié':'')),el('p','',n.text));
 if(n.mine&&canComment)row.append(btn('Modifier',()=>{edit=n.id;text.value=n.text;send.textContent='Enregistrer';form.hidden=false;text.focus()}));
 if(n.mine||x.moderator)row.append(btn('Supprimer',()=>{if(confirm('Supprimer ce commentaire ?'))void run('remove',{id:n.id})}));messages.append(row)}
 }catch{if(valid()){status.textContent='Interactions indisponibles ou accès refusé.';if(action==='read'){counts.hidden=picker.hidden=form.hidden=true;messages.replaceChildren();react.hidden=comment.hidden=true}}}
 finally{pending=false;text.disabled=false;send.disabled=false}
 }
 queueMicrotask(()=>void run());
}
