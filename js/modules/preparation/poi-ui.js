import {create} from '../../utils/dom.js?v=0.6.12';
import {field,selectField,button,statusNode} from '../../components/account-ui.js?v=0.6.12';
import {defaults,newId,normalizeRecord,CATEGORIES,PRIORITIES} from './model.js?v=0.6.12';
import {VISIT_STATUSES,MARKER_SYMBOLS,MARKER_COLORS,POI_LIMITS} from './poi.js?v=0.6.12';

export function addPOIFields(input,select){
 select('visit_status','Statut du lieu',Object.entries(VISIT_STATUSES));
 select('favorite','Coup de cœur',[['non','Non'],['oui','Oui']]);
 select('marker_symbol','Symbole du marqueur',Object.entries(MARKER_SYMBOLS));
 select('marker_color','Couleur du marqueur',Object.entries(MARKER_COLORS));
 for(const [key,label] of [['description','Description'],['history','Histoire et patrimoine'],['anecdotes','Anecdotes / Le savais-tu ?'],['practical','Conseils pratiques et photographiques'],['opening_hours','Horaires'],['price','Tarifs / budget estimé'],['visit_duration','Durée conseillée']])
  input(key,label,{maxLength:POI_LIMITS[key],rows:3},'textarea');
 input('reservation_url','Lien de réservation HTTPS',{type:'url',maxLength:500});
 input('source','Source des informations',{maxLength:500});
 input('verified_at','Date de dernière vérification',{type:'date'});
}
function link(url,label){
 try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)return null;const a=create('a','btn outline',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a}catch{return null}
}
export function appendPOIDetails(container,p){
 const meta=[PRIORITIES[p.priority],VISIT_STATUSES[p.visit_status],p.favorite==='oui'?'♥ Coup de cœur':''].filter(Boolean).join(' · ');
 if(meta)container.append(create('p','poi-meta',meta));
 for(const [k,l] of [['description','Description'],['history','Histoire'],['anecdotes','Anecdotes'],['practical','Conseils pratiques'],['opening_hours','Horaires'],['price','Tarifs'],['visit_duration','Durée conseillée'],['source','Source'],['verified_at','Dernière vérification']]){
  if(p[k]){const section=create('section','poi-detail-block');section.append(create('h4','',l),create('p','map-note',p[k]));container.append(section)}
 }
 for(const [k,l] of [['url','Site officiel'],['reservation_url','Réservation']]){const a=p[k]&&link(p[k],l);if(a)container.append(a)}
}
export function renderPOIEditor(box,record,onSave,onCancel,onPosition){
 const r={...defaults('places'),category:'autre',...record,id:record?.id||newId()};
 const form=create('form','poi-form'),base=create('div','poi-grid'),extra=create('details','poi-extra'),more=create('div','poi-grid'),inputs={};
 let target=base;
 function input(k,label,opts={},tag='input'){const [l,c]=field(label,tag,{value:r[k]??'',...opts});inputs[k]=c;target.append(l);return c}
 function select(k,label,choices){const [l,c]=selectField(label,choices,r[k]);inputs[k]=c;target.append(l);return c}
 input('name','Nom du lieu',{required:true,maxLength:120});
 input('city','Ville',{maxLength:120});input('state','État',{maxLength:120});
 select('category','Catégorie',Object.entries(CATEGORIES));select('priority','Priorité',Object.entries(PRIORITIES));
 input('address','Adresse',{maxLength:250});input('latitude','Latitude',{type:'number',step:'any',min:-90,max:90});input('longitude','Longitude',{type:'number',step:'any',min:-180,max:180});
 input('url','Site officiel HTTPS',{type:'url',maxLength:500});input('notes','Notes privées',{maxLength:1200,rows:3},'textarea');
 target=more;addPOIFields(input,select);extra.append(create('summary','','Informations touristiques et marqueur'),more);
 const actions=create('div','prep-actions'),submit=create('button','btn','Enregistrer le lieu'),msg=statusNode();
 submit.type='submit';actions.append(submit,button('Annuler',onCancel,'btn outline'));if(onPosition)actions.append(button('Choisir sur la carte',onPosition,'btn outline'));
 form.append(base,extra,actions,msg);box.replaceChildren(create('h3','',record?.id?'Modifier le lieu':'Nouveau lieu'),form);
 form.onsubmit=async e=>{e.preventDefault();if(submit.disabled)return;try{
 const next={...r};for(const [k,c] of Object.entries(inputs))next[k]=['latitude','longitude'].includes(k)?(c.value===''?null:Number(c.value)):c.value;
 const validated=normalizeRecord('places',next);submit.disabled=true;await onSave(validated,msg);
 }catch(e){msg.textContent=e.message||'Enregistrement impossible.'}finally{submit.disabled=false}};
 return {setPosition(lat,lng){inputs.latitude.value=String(lat);inputs.longitude.value=String(lng)}};
}
