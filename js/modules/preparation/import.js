import { emptyPlan, defaults } from './model.js?v=0.6.12';
export function parseCSV(source){
 const text=source.replace(/^\uFEFF/,'');
 const first=text.split(/\r?\n/,1)[0];
 const sep=first.split(';').length>first.split(',').length?';':',';
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 function pushCell(){row.push(cell);cell='';closed=false;}
 function pushRow(){pushCell();if(row.some(x=>x!==''))rows.push(row);row=[];}
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else {quoted=false;closed=true;}}else cell+=c;continue;}
  if(c===sep){pushCell();continue;}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();continue;}
  if(c==='"'&&!cell&&!closed){quoted=true;continue;}
  if(c==='"'||closed)throw new Error('CSV mal formé : guillemets.');
  cell+=c;
 }
 if(quoted)throw new Error('CSV mal formé : guillemet non fermé.');
 if(row.length||cell||closed)pushRow();
 if(!rows.length)throw new Error('CSV vide.');
 const headers=rows.shift().map(x=>x.trim());
 if(!headers.includes('id')||!headers.includes('name')||new Set(headers).size!==headers.length||headers.some(x=>!Object.hasOwn(defaults('places'),x)))throw new Error('En-têtes CSV inconnues ; id et name obligatoires.');
 if(rows.length>300)throw new Error('300 lieux maximum par fichier.');
 const result=emptyPlan();
 for(const cells of rows){
  if(cells.length!==headers.length)throw new Error('Nombre de colonnes différent de l’en-tête.');
  const r=Object.fromEntries(headers.map((h,i)=>[h,cells[i].trim()]));
  for(const key of ['latitude','longitude'])if(Object.hasOwn(r,key)){
   if(r[key]==='')r[key]=null;
   else if(!/^-?\d+(\.\d+)?$/.test(r[key]))throw new Error('Coordonnées CSV : utilise le point décimal.');
   else r[key]=Number(r[key]);
  }
  for(const key of ['category','priority','visit_status','favorite','marker_symbol','marker_color'])if(r[key]==='')delete r[key];
  result.places.push(r);
 }
 return result;
}
export function readImport(text,filename){
 if(text.length>1000000)throw new Error('Fichier trop volumineux (1 Mo maximum).');
 if(filename.toLowerCase().endsWith('.csv'))return parseCSV(text);
 if(filename.toLowerCase().endsWith('.json'))return JSON.parse(text.replace(/^\uFEFF/,''));
 throw new Error('Format JSON ou CSV uniquement.');
}
export function downloadText(name,text,type='application/json'){
 const url=URL.createObjectURL(new Blob([text],{type}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export const jsonTemplate={schema_version:1,places:[{...defaults('places'),id:'exemple-lieu',name:'Exemple à remplacer',city:'Seattle',state:'WA',category:'visite',priority:'souhaite',address:'',latitude:null,longitude:null,url:'',notes:''}],stages:[{id:'exemple-etape',name:'Exemple à remplacer',city:'Seattle',state:'WA',start_date:'2027-07-07',end_date:'2027-07-08',notes:''}],events:[{id:'exemple-activite',date:'2027-07-07',start:'10:00',end:'11:00',title:'Exemple à remplacer',category:'visite',status:'a_confirmer',place_id:'exemple-lieu',stage_id:'exemple-etape',notes:''}]};
