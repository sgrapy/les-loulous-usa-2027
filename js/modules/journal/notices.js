import {Auth} from '../../services/auth.js?v=0.8.30';
import {create as el} from '../../utils/dom.js?v=0.8.30';
import {discussion} from './social.js?v=0.8.30';
export const labels={post:'Publication',comment:'Commentaire',reply:'Réponse à mon message',reaction:'Réaction à mon article',poll:'Sondage',closed:'Sondage clos'};
const actions={hide:'Masqué',restore:'Restauré',dismiss:'Classé sans suite'};
export const unread=items=>items.filter(x=>!x.read).length;
const btn=(label,fn)=>{const b=el('button','btn outline',label);b.type='button';b.onclick=fn;return b};
export function notices(box,review=false){
 const root=el('section','notice-center'),status=el('p'),content=el('div'),detail=el('div');
 status.role='status';let busy=false,only=false,data;
 const base=review?'review':'list';
 root.append(el('h2','',review?'Modération du journal':'Notifications du journal'),btn('Actualiser',()=>load()),status,detail,content);box.append(root);
 async function load(action=base,payload={},open){
 if(busy)return;busy=true;status.textContent='Vérification des accès…';
 try{
 const result=await Auth.rpc('loulous_notices',{p_action:action,p_data:payload});
 if(!root.isConnected)return;
 data=result;detail.replaceChildren();content.replaceChildren();
 if(review){moderate();return}
 draw();
 const current=data.items.find(x=>x.key===open);
 if(current){
 detail.append(el('h3','',current.title),btn('Fermer la discussion',()=>detail.replaceChildren()));
 discussion(detail,current.post);const fold=detail.querySelector('details.social');if(fold)fold.open=true;detail.scrollIntoView({block:'nearest'});
 }else if(open)status.textContent='Cette notification n’est plus disponible.';
 }catch{content.replaceChildren();detail.replaceChildren();status.textContent='Accès indisponible. Vérifie le réseau, les droits, la pause du journal et la migration v0.8.26.'}
 finally{busy=false}
 }
 function draw(){
 content.replaceChildren();status.textContent=unread(data.items)+' non lue(s) sur '+data.items.length+' · 100 événements maximum';
 const prefs=el('details'),inputs=[];prefs.append(el('summary','','Choisir mes notifications'));
 for(const [k,v] of Object.entries(labels)){const l=el('label'),i=el('input');i.type='checkbox';i.checked=!data.muted.includes(k);i.value=k;inputs.push(i);l.append(i,el('span','',v));prefs.append(l)}
 prefs.append(btn('Enregistrer',()=>load('prefs',{muted:inputs.filter(i=>!i.checked).map(i=>i.value)})));
 content.append(prefs,btn(only?'Tout afficher':'Non lues',()=>{only=!only;draw()}),btn('Marquer la liste comme lue',()=>load('all')));
 for(const x of data.items){
 if(only&&x.read)continue;
 const row=el('article','social-note');row.append(el('small','',(x.read?'Lu':'Non lu')+' · '+new Date(x.date).toLocaleString('fr-FR')),el('strong','',labels[x.kind]+' · '+x.title),btn('Ouvrir la discussion',()=>load('read',{key:x.key},x.key)));
 if(!x.read)row.append(btn('Marquer comme lu',()=>load('read',{key:x.key})));content.append(row);
 }
 }
 function moderate(){
 status.textContent=data.review.length+' message(s) signalé(s) ou masqué(s)';
 for(const x of data.review){
 const row=el('article','social-note');row.append(el('strong','',(x.hidden?'Masqué':'Signalé')+' · '+x.title+' · '+x.author),el('p','',x.text));
 for(const [k,v] of x.hidden?[['restore','Restaurer']]:[['hide','Masquer'],['dismiss','Classer sans suite']])row.append(btn(v,()=>{if(confirm(v+' ce message ?'))load(k,{id:x.id})}));
 content.append(row);
 }
 content.append(el('h3','','Dernières décisions'));
 for(const x of data.audit)content.append(el('p','',new Date(x.date).toLocaleString('fr-FR')+' · '+x.author+' · '+actions[x.action]+' · '+x.title));
 }
 void load();
}
