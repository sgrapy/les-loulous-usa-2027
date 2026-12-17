import {newTrack,validateTrack,MAX_POINTS} from './model.js?v=0.6.12';
const optional=(node,tag)=>{const a=node.getElementsByTagNameNS('*',tag)[0]?.textContent?.trim();return a?Number(a):null};
export function importGPX(text,mode,date){
 if(typeof text!=='string'||text.length>2000000||/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('GPX invalide ou supérieur à 2 Mo.');
 const doc=new DOMParser().parseFromString(text,'application/xml');
 if(doc.getElementsByTagName('parsererror').length||doc.documentElement.localName!=='gpx')throw Error('GPX incorrect.');
 const track=newTrack(mode,date);
 let count=0;
 for(const seg of doc.getElementsByTagNameNS('*','trkseg')){
  const points=[];
  for(const p of seg.getElementsByTagNameNS('*','trkpt')){
   if(++count>MAX_POINTS)throw Error('5 000 points maximum ; fractionne le fichier.');
   const t=p.getElementsByTagNameNS('*','time')[0]?.textContent?.trim();
   const coord=k=>p.getAttribute(k)?.trim()?Number(p.getAttribute(k)):NaN;
   points.push({p:[coord('lon'),coord('lat')],t:t?Date.parse(t):null,z:optional(p,'ele'),a:null,v:null,h:null});
  }
  if(points.length)track.segments.push(points);
 }
 if(!count)throw Error('Aucun point de trace GPX (trkpt).');
 return validateTrack(track);
}
export function exportGPX(track){
 validateTrack(track);
 return '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Les loulous" xmlns="http://www.topografix.com/GPX/1/1"><trk>'+track.segments.map(seg=>'<trkseg>'+seg.map(x=>'<trkpt lat="'+x.p[1]+'" lon="'+x.p[0]+'">'+(x.z===null?'':'<ele>'+x.z+'</ele>')+(x.t===null?'':'<time>'+new Date(x.t).toISOString()+'</time>')+'</trkpt>').join('')+'</trkseg>').join('')+'</trk></gpx>';
}
