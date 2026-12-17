import {point,resultFromLine} from './model.js?v=0.6.12';
export function parseTrace(name,text){
 if(text.length>2000000)throw Error('Fichier trop volumineux (2 Mo).');
 let c;const ext=name.split('.').at(-1).toLowerCase();
 if(['json','geojson'].includes(ext)){let obj=JSON.parse(text);if(obj.type==='FeatureCollection'){if(obj.features?.length!==1)throw Error('Un seul tracé par fichier.');obj=obj.features[0]}if(obj.type==='Feature')obj=obj.geometry;if(obj?.type!=='LineString')throw Error('GeoJSON LineString attendu.');c=obj.coordinates?.map(p=>p.slice(0,2))}
 else if(['gpx','kml'].includes(ext)){
  if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('XML non accepté.');
  const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('XML incorrect.');
  const nodes=(el,n)=>[...el.getElementsByTagNameNS('*',n)];
  if(ext==='gpx'){const groups=[...nodes(doc,'trkseg'),...nodes(doc,'rte')];if(groups.length!==1)throw Error('Un seul segment GPX continu attendu.');const pts=nodes(groups[0],groups[0].localName==='rte'?'rtept':'trkpt');c=pts.map(p=>[p.hasAttribute('lon')?Number(p.getAttribute('lon')):NaN,p.hasAttribute('lat')?Number(p.getAttribute('lat')):NaN]);}
  else {const lines=nodes(doc,'LineString');if(lines.length!==1)throw Error('Un seul LineString KML attendu.');c=(nodes(lines[0],'coordinates')[0]?.textContent||'').trim().split(/\s+/).map(s=>s.split(',').slice(0,2).map(v=>v.trim()?Number(v):NaN));}
 }else throw Error('Format GPX, KML ou GeoJSON attendu.');
 return resultFromLine(c);
}
const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function exportTrace(r,ext){const c=r.result?.coordinates;if(!c?.every(point))throw Error('Aucun tracé.');
 if(ext==='geojson')return JSON.stringify({type:'Feature',properties:{name:r.name,source:r.result.source},geometry:{type:'LineString',coordinates:c}},null,2);
 if(ext==='gpx')return '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Les loulous" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>'+xml(r.name)+'</name><trkseg>'+c.map(p=>'<trkpt lat="'+p[1]+'" lon="'+p[0]+'"/>').join('')+'</trkseg></trk></gpx>';
 if(ext==='kml')return '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><name>'+xml(r.name)+'</name><LineString><coordinates>'+c.map(p=>p.join(',')).join(' ')+'</coordinates></LineString></Placemark></kml>';
 throw Error('Format inconnu.');
}

// Les tracés indépendants ne sont jamais soudés artificiellement.
export function parseTraceChoices(name,text){
 if(text.length>2000000)throw Error('Fichier trop volumineux (2 Mo).');
 const ext=name.split('.').at(-1).toLowerCase();
 if(ext!=='kml'&&ext!=='kmz')return [{name:'Tracé',result:parseTrace(name,text)}];
 if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('XML non accepté.');
 const doc=new DOMParser().parseFromString(text,'application/xml');
 if(doc.getElementsByTagName('parsererror').length)throw Error('XML incorrect.');
 const nodes=(el,n)=>[...el.getElementsByTagNameNS('*',n)];
 const lines=nodes(doc,'LineString');if(!lines.length)throw Error('Aucun tracé dans ce KML. Les repères seuls ou NetworkLink ne contiennent pas de géométrie routière.');
 if(lines.length>100)throw Error('Trop de tracés : exporte seulement le calque souhaité.');
 return lines.map((line,i)=>{
  let p=line.parentElement;while(p&&p.localName!=='Placemark')p=p.parentElement;
  const title=p?nodes(p,'name')[0]?.textContent?.trim().slice(0,120):null;
  const c=(nodes(line,'coordinates')[0]?.textContent||'').trim().split(/\s+/).map(s=>s.split(',').slice(0,2).map(v=>v.trim()?Number(v):NaN));
  return {name:(title||'Tracé')+' · '+(i+1),result:resultFromLine(c)};
 });
}
