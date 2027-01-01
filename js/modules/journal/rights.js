import {Auth} from '../../services/auth.js?v=0.8.32';
import {create as el} from '../../utils/dom.js?v=0.8.32';
const permissions={view:'Lire le journal connecté',publish:'Publier',upload:'Importer des médias',photos:'Accéder aux photos',comment:'Commenter',react:'Réagir',vote:'Voter',poll:'Créer des sondages'};
export function journalRights(host){
 const root=el('details','account-panel'),status=el('p'),area=el('div');
 root.append(el('summary','','Droits individuels du journal et des photos'),el('p','','Décocher retire un droit. Cocher conserve les limites du rôle et les autres restrictions.'),status,area);host.append(root);
 let busy=false;
 async function load(p_member=null,p_denied=null,p_revision=null){
 if(busy)return;busy=true;status.textContent='Vérification…';area.replaceChildren();
 try{const users=await Auth.rpc('loulous_journal_rights',{p_member,p_denied,p_revision});if(!root.isConnected)return;
 for(const u of users){
 const card=el('div','social-note'),controls=el('div','moment-tools');card.append(el('strong','',u.name+' · '+u.role),controls);
 const list=[];
 for(const [k,v] of Object.entries(permissions)){
 if(u.role==='visitor'&&['publish','upload','poll'].includes(k))continue;
 const l=el('label'),i=el('input');i.type='checkbox';i.checked=!u.denied.includes(k);i.value=k;list.push(i);l.append(i,el('span','',v));controls.append(l)
 }
 const save=el('button','btn','Enregistrer pour '+u.name);save.type='button';save.onclick=()=>{
 const next=u.denied.filter(k=>!list.some(i=>i.value===k)).concat(list.filter(i=>!i.checked).map(i=>i.value));
 if(confirm('Appliquer les droits à '+u.name+' ?'))load(u.id,next,u.revision)
 };card.append(save);area.append(card)
 }status.textContent=p_member?'Droits enregistrés.':'';
 }catch{status.textContent='Accès refusé ou version modifiée. Referme et rouvre ce panneau.'}finally{busy=false}
 }
 root.ontoggle=()=>{if(root.open)load()}
}
