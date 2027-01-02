import {validateBlocks,plainBody} from './blocks.js?v=0.9.12';
export const TYPES=Object.freeze({
 article:'Article',express:'Publication express',anecdote:'Anecdote',discovery:'Découverte touristique',daily:'Bilan libre',
 message:'Message court',favorite:'Coup de cœur',golden:'Golden hour',story:'Story (24 h)',comparison:'France / USA',unusual:'Moment insolite',retrospective:'Rétrospective'
});
export const AUDIENCES=Object.freeze({private:'Personnel (brouillon)',public:'Internet (public)',members:'Membres connectés',travelers:'Voyageurs uniquement',selected:'Membres sélectionnés'});
export const emptyContent=()=>({type:'article',title:'',summary:'',body:'',city:''});
export function validateContent(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||!Object.keys(value).every(k=>['type','title','summary','body','city','blocks'].includes(k))||typeof value.type!=='string'||!Object.hasOwn(TYPES,value.type))throw new Error('JOURNAL_INVALID');
 const out={type:value.type};
 for(const [k,max] of Object.entries({title:120,summary:500,body:16000,city:80})){
  if(typeof value[k]!=='string'||Array.from(value[k]).length>max)throw new Error('JOURNAL_INVALID');
  out[k]=value[k].trim();
 }
 if(!out.title)throw new Error('JOURNAL_INVALID');
 if(Object.hasOwn(value,'blocks')){out.blocks=validateBlocks(value.blocks);const body=plainBody(out.blocks);if(body!==value.body||Array.from(body).length>16000)throw new Error('JOURNAL_INVALID');out.body=body}
 return out;
}
export function normalizeFeed(value){
 if(!Array.isArray(value))throw new Error('JOURNAL_INVALID');
 return value.map(p=>{
  const c=validateContent({type:p.type,title:p.title,summary:p.summary,body:p.body,city:p.city,...(p.blocks!==undefined?{blocks:p.blocks}:{})});
  if(typeof p.id!=='string'||typeof p.author!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p.date))throw new Error('JOURNAL_INVALID');
  if(p.photos!==undefined){
   if(!['express','story'].includes(p.type)||!Array.isArray(p.photos)||!p.photos.length||p.photos.length>20||p.photos.some(f=>!f||typeof f.id!=='string'||!/^[a-f0-9-]{36}$/.test(f.id)||typeof f.sticker!=='string'||!/^[a-z0-9-]{0,64}$/.test(f.sticker)))throw Error('JOURNAL_INVALID');
   if(p.type==='story'){c.until=Date.parse(p.expires_at);if(!Number.isFinite(c.until))throw Error('JOURNAL_INVALID')}
   c.photos=p.photos.map(({id,sticker})=>({id,sticker}));
  }
  if(p.videos!==undefined){
   if(p.type!=='express'||p.blocks!==undefined||!Array.isArray(p.videos)||!p.videos.length||p.videos.length>20||new Set(p.videos).size!==p.videos.length||p.videos.some(x=>typeof x!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x)))throw Error('JOURNAL_INVALID');
   c.videos=[...p.videos];
  }
  if(typeof p.avatar==="string")c.avatar=p.avatar;
  if(typeof p.published_at==="string"&&Number.isFinite(Date.parse(p.published_at)))c.published_at=p.published_at;
  return {...c,id:p.id,author:p.author,date:p.date};
 });
}
export function filterFeed(posts,query='',type=''){
 const words=query.trim().toLocaleLowerCase('fr').split(/\s+/).filter(Boolean);
 return posts.filter(p=>(!type||p.type===type)&&words.every(w=>[p.title,p.summary,p.body,p.city,p.author].join(' ').toLocaleLowerCase('fr').includes(w)));
}
export function postStatus(p,now=Date.now()){
 if(p.deleted)return 'Corbeille';
 if(p.audience==='private')return 'Brouillon privé';
 if(p.content.type==='story'&&new Date(p.published_at).getTime()+86400000<=now)return 'Story expirée (archive personnelle)';
 return AUDIENCES[p.audience]||'Audience inconnue';
}

// The timestamp is the actual publication time; the browser renders it in the viewer's time zone.
export function publicationLabel(stamp,day){
 if(typeof stamp==='string'&&Number.isFinite(Date.parse(stamp))){
  const d=new Date(stamp);
  return new Intl.DateTimeFormat('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'}).format(d)+' à '+new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit',timeZoneName:'short'}).format(d);
 }
 return String(day||'').split('-').reverse().join('/');
}
