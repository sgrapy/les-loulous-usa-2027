import { styles,styleChoices } from './providers.js?v=0.6.12';
import { create } from '../../utils/dom.js?v=0.6.12';
import { selectField,button } from '../../components/account-ui.js?v=0.6.12';
export const DEFAULT_PREFS=Object.freeze({style:'topographic',markerSize:'normal',rotation:true,legend:true});
const key=id=>'loulous.map.preferences.v1.'+id;
export function normalizePrefs(p){
 return {style:Object.hasOwn(styles,p?.style)?p.style:DEFAULT_PREFS.style,markerSize:p?.markerSize==='large'?'large':'normal',rotation:p?.rotation!==false,legend:p?.legend!==false};
}
export function readPrefs(id){try{return normalizePrefs(JSON.parse(localStorage.getItem(key(id))||'null'))}catch{return {...DEFAULT_PREFS}}}
export function savePrefs(id,p){const data=normalizePrefs(p);try{localStorage.setItem(key(id),JSON.stringify(data));return true}catch{return false}}
export function renderMapPrefs(box,id){
 const p=readPrefs(id),form=create('div','map-preferences');
 form.append(create('h3','','Préférences cartographiques'));
 const [sL,s]=selectField('Fond préféré',styleChoices,p.style),[zL,z]=selectField('Taille des marqueurs',[['normal','Normale'],['large','Grande']],p.markerSize);
 const rL=create('label','map-check',''),r=create('input');r.type='checkbox';r.checked=p.rotation;rL.append(r,create('span','','Autoriser rotation et inclinaison'));
 const legendLabel=create('label','map-check',''),legend=create('input');legend.type='checkbox';legend.checked=p.legend;legendLabel.append(legend,create('span','','Afficher la légende de la carte'));
 const status=create('p','hint',''),save=()=>{status.textContent=savePrefs(id,{style:s.value,markerSize:z.value,rotation:r.checked,legend:legend.checked})?'Préférences enregistrées sur cet appareil.':'Stockage local indisponible.'};
 status.setAttribute('role','status');
 form.append(sL,zL,rL,legendLabel,button('Enregistrer les préférences',save),button('Réinitialiser',()=>{s.value=DEFAULT_PREFS.style;z.value=DEFAULT_PREFS.markerSize;r.checked=DEFAULT_PREFS.rotation;legend.checked=DEFAULT_PREFS.legend;save()},'btn outline'),status,create('p','hint','Les fonds USGS sont principalement destinés aux USA. Si les tuiles sont indisponibles, choisis Liberty. Préférences locales, propres à ce compte et cet appareil.'));box.append(form);
}
