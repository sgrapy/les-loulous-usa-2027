import {DAYS} from '../preparation/model.js?v=0.8.32';
export const GALLON_L=3.785411784, MILE_KM=1.609344;
export const KINDS={vehicle:'Véhicule de location',fuel:'Pleins de carburant',parking:'Parkings',toll:'Péages',expense:'Dépenses (USD/EUR)',rate:'Taux de conversion fixe'};
export const CATEGORY={vehicle:'vehicle',fuel:'fuel',parking:'parking',toll:'parking',expense:'finance',rate:'finance'};
export const IDS={vehicle:'00000000-0000-0000-0000-000000000073',rate:'00000000-0000-0000-0000-000000000074'};
export const FUEL={regular:'Regular',midgrade:'Midgrade',premium:'Premium',diesel:'Diesel',other:'Autre'};
export const EXPENSE={fuel:'Carburant',parking:'Parking',toll:'Péage',rental:'Location',other:'Autre'};
const text=(key,label,required=false)=>({key,label,type:'text',required});
const number=(key,label,max,dec=2,min=0,required=false)=>({key,label,type:'number',max,dec,min,required});
const select=(key,label,choices,required=true)=>({key,label,type:'select',choices,required});
const coord=[number('latitude','Latitude',90,6,-90),number('longitude','Longitude',180,6,-180)];
const tm={key:'time',label:'Heure locale',type:'time'};
export const FIELDS={
 vehicle:[text('make','Marque',true),text('model','Modèle'),text('vehicle_class','Catégorie'),text('company','Loueur'),{key:'pickup_date',label:'Récupération',type:'date'},{key:'return_date',label:'Restitution',type:'date'},text('pickup_place','Lieu de récupération'),text('return_place','Lieu de restitution'),number('tank_liters','Capacité du réservoir (L)',1000,2,.01),number('initial_km','Compteur initial (km)',2000000),number('final_km','Compteur final (km)',2000000),text('driver','Conducteur(s)')],
 fuel:[tm,text('station','Station-service',true),text('city','Ville'),select('fuel_type','Carburant',FUEL),number('liters','Quantité',1000,3,.001,true),number('odometer_km','Compteur',2000000),{key:'full',label:'Plein complet',type:'checkbox',required:true},text('driver','Conducteur'),...coord],
 parking:[tm,text('name','Nom du parking',true),text('city','Ville'),number('duration_min','Durée (min)',10080,0),...coord],
 toll:[tm,text('name','Péage / route',true),text('city','Ville'),...coord],
 expense:[select('expense_type','Type de dépense',EXPENSE),number('amount_usd','Montant USD',100000,2,0,true),{key:'ref',label:'Lier à un enregistrement (facultatif)',type:'ref'}],
 rate:[number('eur_per_usd','EUR pour 1 USD',100,6,.000001,true),number('france_eur_per_l','Prix de référence France (EUR/L, facultatif)',100)]
};
export const round=(n,dec=2)=>Number(n.toFixed(dec));
export function parseTransport(kind,day,raw,{volume='l',odometer='km'}={}){
 if(!Object.hasOwn(FIELDS,kind)||!raw||Object.keys(raw).some(k=>!FIELDS[kind].some(f=>f.key===k)))throw Error('Champ inconnu.');
 if(IDS[kind]?day!==null:!DAYS.includes(day))throw Error('Choisis une date du voyage.');
 const payload={};
 for(const f of FIELDS[kind]){
  const val=raw[f.key];if(f.type==='checkbox'){if(typeof val!=='boolean')throw Error('Précise si le plein est complet.');payload[f.key]=val;continue}
  if(val===undefined||val===null||String(val).trim()===''){if(f.required)throw Error(f.label+' obligatoire.');continue}
  const str=String(val).trim();
  if(f.type==='number'){
   if(!/^-?\d+(?:[.,]\d{1,6})?$/.test(str))throw Error(f.label+' invalide.');
   let n=Number(str.replace(',','.'));
   if(f.key==='liters'&&volume==='gal')n=round(n*GALLON_L,3);
   else if(f.key==='odometer_km'&&odometer==='mi')n=round(n*MILE_KM,2);
   if(!Number.isFinite(n)||n<f.min||n>f.max||round(n,f.dec)!==n)throw Error(f.label+' : valeur hors limites ou précision excessive.');
   payload[f.key]=n;
  }else if(f.type==='select'){if(!Object.hasOwn(f.choices,str))throw Error(f.label+' invalide.');payload[f.key]=str}
  else if(f.type==='date'){if(!DAYS.includes(str))throw Error(f.label+' hors séjour.');payload[f.key]=str}
  else if(f.type==='time'){if(!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(str))throw Error(f.label+' invalide.');payload[f.key]=str}
  else if(f.type==='ref'){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(str))throw Error('Référence invalide.');payload[f.key]=str}
  else{if(str.length>160)throw Error(f.label+' trop long.');payload[f.key]=str;}
 }
 if(('latitude' in payload)!==('longitude' in payload))throw Error('Renseigne les deux coordonnées ou aucune.');
 if(payload.pickup_date&&payload.return_date&&payload.pickup_date>payload.return_date)throw Error('Restitution antérieure à la récupération.');
 if(payload.initial_km!==undefined&&payload.final_km!==undefined&&payload.final_km<payload.initial_km)throw Error('Compteur final inférieur au compteur initial.');
 return payload;
}
export function consumption(fuel,expenses=[]){
 const fills=fuel.filter(r=>!r.deleted&&r.kind==='fuel').sort((a,b)=>(a.day+'T'+(a.payload.time||'')).localeCompare(b.day+'T'+(b.payload.time||''))||a.id.localeCompare(b.id));
 const paid=new Map(expenses.filter(r=>!r.deleted&&r.kind==='expense'&&r.payload.expense_type==='fuel'&&r.payload.ref).map(r=>[r.payload.ref,r.payload.amount_usd]));
 const intervals=[];let start=-1;
 for(let i=0;i<fills.length;i++){
  const r=fills[i]; if(!r.payload.full)continue;
  if(start>=0){const prev=fills[start], group=fills.slice(start,i+1), tail=group.slice(1), from=prev.payload.odometer_km,to=r.payload.odometer_km;
   const ordered=group.every((x,j)=>!j||x.day!==group[j-1].day||x.payload.time&&group[j-1].payload.time&&x.payload.time>group[j-1].payload.time);
   const known=group.map(x=>x.payload.odometer_km).filter(Number.isFinite);
   const valid=ordered&&Number.isFinite(from)&&Number.isFinite(to)&&to>from&&known.every((v,j)=>!j||v>=known[j-1])&&group.every(x=>x.payload.fuel_type===prev.payload.fuel_type)&&tail.every(x=>Number.isFinite(x.payload.liters)&&x.payload.liters>0);
   if(valid){const km=to-from,liters=tail.reduce((n,x)=>n+x.payload.liters,0),usd=tail.every(x=>paid.has(x.id))?tail.reduce((n,x)=>n+paid.get(x.id),0):null;intervals.push({from:prev.day,to:r.day,km,liters,usd,l100:liters/km*100,mpg:km/MILE_KM/(liters/GALLON_L),usd100:usd===null?null:usd/km*100})}
  }start=i;
 }
 const km=intervals.reduce((n,x)=>n+x.km,0),liters=intervals.reduce((n,x)=>n+x.liters,0),usd=intervals.length&&intervals.every(x=>x.usd!==null)?intervals.reduce((n,x)=>n+x.usd,0):null;
 return {intervals,km,liters,l100:km?liters/km*100:null,mpg:liters?km/MILE_KM/(liters/GALLON_L):null,usd100:usd!==null&&km?usd/km*100:null,fillCount:fills.length,totalLiters:fills.length?fills.reduce((n,x)=>n+x.payload.liters,0):null};
}
export function expenseTotals(rows){const out={};let total=null;for(const r of rows){if(r.kind!=='expense'||r.deleted)continue;const p=r.payload;out[p.expense_type]=(out[p.expense_type]??0)+p.amount_usd;total=(total??0)+p.amount_usd}return {total,byType:out}}
export const money=(usd,rate)=>usd===null?'—':new Intl.NumberFormat('fr-FR',{style:'currency',currency:'USD'}).format(usd)+(Number.isFinite(rate)?' · '+new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(usd*rate):'');
export const decimal=n=>n===null||n===undefined?'—':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(n);
