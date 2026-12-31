import {Auth} from '../../services/auth.js?v=0.8.25';
import {create as el} from '../../utils/dom.js?v=0.8.25';
export function week(date){
 const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));
 const year=d.getUTCFullYear(),n=Math.ceil(((d-Date.UTC(year,0,1))/86400000+1)/7);
 return year+'-'+String(n).padStart(2,'0');
}
export async function family(box,s){
 const msg=el('p','','Chargement…'),pick=el('select'),grid=el('div','family-grid');
 pick.setAttribute('aria-label','Période de vote');
 box.append(el('h3','','Souvenirs de famille'),el('p','','Une voix par période, modifiable. Photos des publications express accessibles. Dates de publication en UTC. Les 100 premières photos ayant reçu un vote forment la sélection du voyage.'),pick,msg,grid);
 try{
 const posts=await Auth.rpc('loulous_journal_visible');if(!s.alive)return;
 const periods=new Map([['voyage','Voyage · Top 100']]),photos=[];
 for(const p of posts)if(p.type==='express'&&p.photos){
  const day='jour-'+p.date,w='semaine-'+week(p.date);
  periods.set(day,'Jour · '+p.date);periods.set(w,'Semaine · '+week(p.date));
  for(const f of p.photos)photos.push({id:f.id,post:p.id,author:p.author,day,w});
 }
 for(const [id,title] of periods)pick.add(new Option(title,id));
 async function draw(photo=null,clear=false){
  const period=pick.value;pick.disabled=true;grid.inert=true;
  try{
   const votes=await Auth.rpc('loulous_family_votes',{p_period:period,p_photo:photo,p_clear:clear});if(!s.alive)return;
   const unique=new Map();
   for(const f of photos)if([f.day,f.w,'voyage'].includes(period))unique.set(f.id,f);
   const count=f=>votes[f.id]?.count||0;
   const sorted=[...unique.values()].sort((a,b)=>count(b)-count(a)||a.id.localeCompare(b.id));
   grid.replaceChildren();msg.textContent=sorted.length?'Classement provisoire · '+sorted.length+' photos':'Aucune photo partagée pour cette période.';
   sorted.forEach((f,i)=>{
    const card=el('div','media-panel'),img=el('img'),mine=votes[f.id]?.mine;
    img.alt='Photo de '+f.author;img.referrerPolicy='no-referrer';
    const b=el('button','btn outline',mine?'Retirer ma voix':'Voter');b.type='button';b.onclick=()=>draw(f.id,!!mine);
    card.append(img,el('p','',((count(f)&&i<100)?'#'+(i+1)+' · ':'')+f.author+' · '+count(f)+' vote(s)'),b);grid.append(card);
    async function load(){try{const x=await Auth.media('read_post',{post:f.post,id:f.id,thumbnail:true});if(s.alive&&card.isConnected)img.src=x.url}catch{img.alt='Photo indisponible';b.disabled=true}}
    if(typeof IntersectionObserver==='undefined')load();else{const obs=new IntersectionObserver(([e])=>{if(e.isIntersecting){obs.disconnect();load()}});obs.observe(card)}
   });
  }catch{grid.replaceChildren();msg.textContent='Vote indisponible. Vérifie les droits et la connexion.'}
  finally{pick.disabled=false;grid.inert=false}
 }
 pick.onchange=()=>draw();await draw();
 }catch{msg.textContent='Journal indisponible.'}
}
