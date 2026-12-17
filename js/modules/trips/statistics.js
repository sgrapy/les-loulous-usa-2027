import {create} from '../../utils/dom.js?v=0.6.12';
import {selectField} from '../../components/account-ui.js?v=0.6.12';
import {Auth} from '../../services/auth.js?v=0.6.12';
import {profile} from '../../core/session.js?v=0.6.12';
import {normalize,MODES} from './model.js?v=0.6.12';
export function groupRoutes(routes){
 const groups=new Map();
 for(const r of routes.filter(r=>r.result)){if(!groups.has(r.date))groups.set(r.date,[]);groups.get(r.date).push(r)}
 return [...groups].sort(([a],[b])=>a.localeCompare(b));
}
export function summarize(routes){
 const used=new Set(),modes={},out={distance:0,direct:0,seconds:0,missing:0,count:0,days:0,modes};
 for(const r of routes){if(!r?.result||used.has(r.date))continue;used.add(r.date);out.count++;
  const x=r.result;if(x.source==='direct'){out.direct+=x.distance_m;continue}
  out.distance+=x.distance_m;const m=modes[r.mode]??={distance:0,seconds:0,missing:0};m.distance+=x.distance_m;
  if(x.duration_s===null){out.missing++;m.missing++}else{out.seconds+=x.duration_s;m.seconds+=x.duration_s}
 }
 out.days=used.size;return out;
}
const km=n=>(n/1000).toFixed(1)+' km',time=n=>Math.floor(n/3600)+' h '+Math.floor(n%3600/60)+' min';
export async function renderTripStatistics(box){
 const uid=profile?.id;if(!profile?.active||!['administrator','super_admin'].includes(profile.role))return;
 const root=create('section','account-panel trip-statistics'),controls=create('div','trip-stat-controls'),summary=create('div','trip-stat-summary');
 root.append(create('h2','','Statistiques des itinéraires enregistrés'),create('p','hint','Sélectionne un trajet de référence par journée pour éviter de compter plusieurs variantes. Il s’agit du prévu ou des tracés importés, pas de kilomètres réellement parcourus.'),controls,summary);box.append(root);
 const status=create('p','hint','Chargement…');root.append(status);
 const live=()=>root.isConnected&&profile?.active&&profile.id===uid&&['administrator','super_admin'].includes(profile.role);
 try{const response=await Auth.rpc('loulous_routes_get');if(!live())return;const groups=groupRoutes(normalize(response.document).routes),selected=new Map();
  function draw(){if(!live())return;const s=summarize([...selected.values()]);summary.replaceChildren(create('h3','','Total de la sélection'),create('p','',s.days+' journée(s) sélectionnée(s)'),create('p','',km(s.distance)+' calculés ou importés · '+time(s.seconds)+' de durée connue'+(s.missing?' · '+s.missing+' durée(s) inconnue(s)':'')),create('p','',km(s.direct)+' à vol d’oiseau (exclus du total principal)'));
   for(const [mode,m] of Object.entries(s.modes))summary.append(create('p','',MODES[mode]+' : '+km(m.distance)+' · '+time(m.seconds)+(m.missing?' · durées partielles':'')));
  }
  for(const [date,rs] of groups){const [label,control]=selectField(date,[['','Ne pas comptabiliser'],...rs.map(r=>[r.id,r.name+' · '+km(r.result.distance_m)+(r.result.source==='direct'?' (indicatif)':'')])],rs.length===1?rs[0].id:'');if(rs.length===1)selected.set(date,rs[0]);control.onchange=()=>{const r=rs.find(r=>r.id===control.value);if(r)selected.set(date,r);else selected.delete(date);draw()};controls.append(label)}
  status.textContent=groups.length?'Les choix sont temporaires et ne modifient pas les itinéraires.':'Aucun trajet sauvegardé avec un tracé.';draw();
 }catch{if(live())status.textContent='Impossible de charger les itinéraires privés.'}
}
