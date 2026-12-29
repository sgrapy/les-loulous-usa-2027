export function point(lat,lon){
 if([lat,lon].some(v=>typeof v!=='number'&&(typeof v!=='string'||!v.trim())))return null;
 lat=Number(lat);lon=Number(lon);
 return Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat,lon}:null;
}
export function exif(buffer){
 try{
 const v=new DataView(buffer);
 if(v.getUint16(0)!==0xffd8)return {};
 for(let i=2;i+4<=v.byteLength;){
 const marker=v.getUint16(i),size=v.getUint16(i+2);
 if(size<2||marker===0xffda||marker===0xffd9||i+2+size>v.byteLength)break;
 if(marker===0xffe1&&size>=16&&v.getUint32(i+4)===0x45786966&&v.getUint16(i+8)===0){
 const t=new DataView(buffer,i+10,size-8),le=t.getUint16(0)===0x4949;
 const u=p=>t.getUint16(p,le),n=p=>t.getUint32(p,le);
 if((!le&&u(0)!==0x4d4d)||u(2)!==42)return {};
 function directory(offset){
 const tags=new Map();if(!offset)return tags;
 const count=u(offset);if(count>1024)throw Error();
 for(let j=0;j<count;j++){
 const p=offset+2+j*12,type=u(p+2),len=n(p+4),unit=[0,1,1,2,4,8][type];
 if(!unit||!len||len>256)continue;
 const a=len*unit<=4?p+8:n(p+8);if(a+len*unit>t.byteLength)continue;
 const value=type===2?new TextDecoder().decode(new Uint8Array(buffer,t.byteOffset+a,len)).split('\0')[0].trim():
 Array.from({length:len},(_,k)=>{const b=a+k*unit;return type===1?t.getUint8(b):type===3?u(b):type===4?n(b):n(b)/n(b+4)});
 tags.set(u(p),type===2||len>1?value:value[0]);
 }return tags;
 }
 const main=directory(n(4)),sub=directory(main.get(34665)),gps=directory(main.get(34853));
 function coord(k,refs){
 const d=gps.get(k),r=gps.get(k-1);
 if(!Array.isArray(d)||d.length!==3||!d.every(Number.isFinite)||d[1]>=60||d[2]>=60||!refs.includes(r))return NaN;
 return (r===refs[0]?1:-1)*(d[0]+d[1]/60+d[2]/3600);
 }
 const date=String(sub.get(36867)||'').replace(/^(\d{4}):(\d\d):(\d\d) /,'$1-$2-$3T');
 const out={...point(coord(2,['N','S']),coord(4,['E','W']))};
 if(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(date)&&Number.isFinite(Date.parse(date+'Z')))out.date=date;
 for(const [key,value] of Object.entries({make:main.get(271),model:main.get(272),orientation:main.get(274),offset:sub.get(36881),iso:sub.get(34855),focal:sub.get(37386),aperture:sub.get(33437),exposure:sub.get(33434),altitude:gps.get(6)*(gps.get(5)===1?-1:1)}))
 if(Number.isFinite(value)||typeof value==='string'&&value)out[key]=value;
 return out;
 }
 i+=size+2;
 }
 }catch{}return {};
}
export async function inspect(file){try{return exif(await file.slice(0,1048576).arrayBuffer())}catch{return {}}}
