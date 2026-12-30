import {validateProjection} from './model.js?v=0.8.14';
const enc=new TextEncoder();
const xml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const csvCell=v=>{let s=String(v??'');if(typeof v==='string'&&/^[\s\u0000-\u001f]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
export function exportData(p){validateProjection(p);return {schema_version:1,generated_at:p.generated_at,from:p.from,to:p.to,daily:p.daily.filter(r=>!r.deleted),reports:p.reports,transport:p.transport}}
export function tables(p){
 const d=exportData(p);
 return [
 ['Relevés',[['Date','Catégorie','Statut','Champ','Valeur','Provenance','Révision'],...d.daily.flatMap(r=>Object.entries(r.values).map(([k,v])=>[r.day,r.category,r.validated?'Validé':'Brouillon',k,v,r.sources?.[k]||'non renseignée',r.revision]))]],
 ['Bilans',[['Date','Statut','Champ','Valeur','Révision'],...d.reports.flatMap(r=>Object.entries(r.payload).map(([k,v])=>[r.day,r.validated?'Validé':'Brouillon',k,v,r.revision]))]],
 ['Registre',[['Date','Type','Champ','Valeur','Révision'],...d.transport.flatMap(r=>Object.entries(r.payload).map(([k,v])=>[r.day??'Voyage',r.kind,k,v,r.revision]))]]
 ];
}
export const csv=rows=>'\ufeff'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n')+'\r\n';
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
const crc32=b=>{let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0};
export function zip(entries){
 const files=[],central=[];let offset=0,centralSize=0;
 for(const [name,value] of entries){const n=enc.encode(name),b=typeof value==='string'?enc.encode(value):value,crc=crc32(b);const h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);h.set(n,30);files.push(h,b);
 const c=new Uint8Array(46+n.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint16(14,33,true);w.setUint32(16,crc,true);w.setUint32(20,b.length,true);w.setUint32(24,b.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);c.set(n,46);central.push(c);offset+=h.length+b.length;centralSize+=c.length}
 const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
 const out=new Uint8Array(offset+centralSize+22);let i=0;for(const b of [...files,...central,end]){out.set(b,i);i+=b.length}return out
}
export function excel(p){
 const t=tables(p),ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 return zip([
 ['[Content_Types].xml',header+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+t.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'],
 ['_rels/.rels',header+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
 ['xl/workbook.xml',header+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+t.map(([name],i)=>'<sheet name="'+xml(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'],
 ['xl/_rels/workbook.xml.rels',header+'<Relationships xmlns="'+pkg+'">'+t.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>'],
 ...t.map(([,rows],i)=>['xl/worksheets/sheet'+(i+1)+'.xml',header+'<worksheet xmlns="'+ns+'"><sheetData>'+rows.map((r,j)=>'<row r="'+(j+1)+'">'+r.map((v,k)=>{const a=String.fromCharCode(65+k)+(j+1);return typeof v==='number'&&Number.isFinite(v)?'<c r="'+a+'"><v>'+v+'</v></c>':'<c r="'+a+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>'}).join('')+'</row>').join('')+'</sheetData></worksheet>'])
 ]);
}
export function htmlPrint(p){return '<!doctype html><html lang="fr"><meta charset="utf-8"><title>Les Loulous aux USA — statistiques</title><style>body{font:14px system-ui;color:#172d39;margin:2rem}table{width:100%;border-collapse:collapse;table-layout:auto}td,th{border:1px solid #ccc;padding:5px;text-align:left;overflow-wrap:anywhere;white-space:pre-wrap}tr{break-inside:avoid}h2{break-after:avoid}@media print{body{margin:0}}</style><h1>Les Loulous aux USA — statistiques</h1><p>'+xml(p.from)+' au '+xml(p.to)+' · données autorisées, brouillons distingués</p>'+tables(p).map(([name,rows])=>'<h2>'+xml(name)+'</h2><table><thead><tr>'+rows[0].map(v=>'<th>'+xml(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(1).map(r=>'<tr>'+r.map(v=>'<td>'+xml(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>').join('')+'</html>'}
export function archive(p){return zip([['statistiques.json',JSON.stringify(exportData(p),null,2)],...tables(p).map(([n,r])=>[n.toLowerCase()+'.csv',csv(r)]),['statistiques.xlsx',excel(p)],['bilan-imprimable.html',htmlPrint(p)]])}
