// Lecture ZIP locale restreinte aux KML. Pas de réseau ni d'extraction sur disque.
const MAX=2000000;
const crc32=bytes=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
export async function readKMZ(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength>MAX||buffer.byteLength<22)throw Error('KMZ invalide ou trop volumineux (2 Mo).');
 const v=new DataView(buffer),n=v.byteLength,u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
 let end=-1;for(let i=n-22;i>=Math.max(0,n-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===n){end=i;break;}
 if(end<0||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))throw Error('Archive ZIP non reconnue.');
 const count=u16(end+10),size=u32(end+12),start=u32(end+16);if(!count||count>100||start+size>end)throw Error('Archive ZIP non prise en charge.');
 const entries=[];let pos=start;
 for(let i=0;i<count;i++){
  if(pos+46>start+size||u32(pos)!==0x02014b50)throw Error('Répertoire ZIP invalide.');
  const flags=u16(pos+8),method=u16(pos+10),crc=u32(pos+16),compressed=u32(pos+20),expanded=u32(pos+24),len=u16(pos+28),extra=u16(pos+30),comment=u16(pos+32),offset=u32(pos+42);
  if(pos+46+len+extra+comment>start+size)throw Error('Entrée ZIP invalide.');
  const name=new TextDecoder().decode(new Uint8Array(buffer,pos+46,len));pos+=46+len+extra+comment;
  if(/\.kml$/i.test(name))entries.push({name,flags,method,crc,compressed,expanded,offset});
 }
 const e=entries.length===1?entries[0]:entries.find(x=>x.name.toLowerCase()==='doc.kml');
 if(!e)throw Error('Un fichier KML unique ou doc.kml attendu dans le KMZ.');
 if(e.flags&1||![0,8].includes(e.method)||e.expanded>MAX||e.compressed>MAX||e.offset+30>start||u32(e.offset)!==0x04034b50)throw Error('KML compressé non pris en charge.');
 const data=e.offset+30+u16(e.offset+26)+u16(e.offset+28);if(data+e.compressed>start)throw Error('Données ZIP invalides.');
 const bytes=new Uint8Array(buffer,data,e.compressed);let out;
 if(e.method===0)out=bytes;else{
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();const chunks=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX||total>e.expanded)throw Error('KML décompressé trop volumineux.');chunks.push(value)}}
  finally{await reader.cancel().catch(()=>{});}
  out=new Uint8Array(total);let at=0;for(const c of chunks){out.set(c,at);at+=c.length;}
 }
 if(out.length!==e.expanded||crc32(out)!==e.crc)throw Error('KML corrompu.');
 return new TextDecoder('utf-8',{fatal:true}).decode(out);
}
