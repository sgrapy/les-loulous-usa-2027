export const styles={
 'Pacific Northwest':['#faf0d7','#154f46','#be512a'],
 'Route 66':['#fff4dd','#182f50','#b33434'],
 'Désert du Nevada':['#ffe1af','#763323','#ac4c25'],
 'Las Vegas de nuit':['#14152c','#ffbe55','#68dfd6']
};
export function cells(n,w,h){
 if(![1,2,3,4].includes(n))throw Error('COUNT');
 const g=14,a=(w-g)/2,b=(h-g)/2;
 if(n===1)return [[0,0,w,h]];
 if(n===2)return w>=h?[[0,0,a,h],[a+g,0,a,h]]:[[0,0,w,b],[0,b+g,w,b]];
 if(n===3)return [[0,0,a,h],[a+g,0,a,b],[a+g,b+g,a,b]];
 return [[0,0,a,b],[a+g,0,a,b],[0,b+g,a,b],[a+g,b+g,a,b]];
}
export function paint(canvas,items,opts){
 const [paper,ink,accent]=styles[opts.theme],w=canvas.width,h=canvas.height;
 const g=canvas.getContext('2d'),footer=opts.plain?0:220,m=opts.plain?0:50;
 g.fillStyle=paper;g.fillRect(0,0,w,h);
 if(!opts.plain){
  g.lineWidth=5;g.strokeStyle=ink;g.strokeRect(19,19,w-38,h-38);
  g.lineWidth=12;
  for(let x=45,i=0;x<w-60;x+=36,i++){
   g.strokeStyle=i%2?ink:accent;g.beginPath();g.moveTo(x,42);g.lineTo(x+13,27);g.stroke();
  }
 }
 cells(items.length,w-2*m,h-2*m-footer).forEach(([x,y,a,b],i)=>{
  const {image,arts,fx,fy}=items[i];
  const k=Math.max(a/image.width,b/image.height),iw=k*image.width,ih=k*image.height;
  g.save();g.translate(m+x,m+y);g.beginPath();g.rect(0,0,a,b);g.clip();
  g.translate((a-iw)*fx,(b-ih)*fy);g.drawImage(image,0,0,iw,ih);
  for(const l of arts){
   const sw=l.size*iw/1000,sh=sw*l.img.height/l.img.width;
   g.save();g.translate(l.x*iw/1000,l.y*ih/1000);g.rotate(l.angle*Math.PI/180);
   g.drawImage(l.img,-sw/2,-sh/2,sw,sh);g.restore();
  }
  g.restore();
 });
 if(opts.plain)return;
 g.fillStyle=accent;g.font='bold 28px sans-serif';g.fillText('★   LES LOULOUS AUX USA     /     2027',56,h-216,w-350);
 g.fillStyle=ink;g.font='italic bold 94px Georgia, serif';g.fillText(opts.title,50,h-119,w-335);
 g.font='32px sans-serif';g.fillText(opts.caption,56,h-58,w-335);
 g.translate(w-155,h-147);g.rotate(-.16);g.strokeStyle=accent;g.lineWidth=5;
 for(const r of [93,81]){g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.stroke()}
 g.fillStyle=accent;g.textAlign='center';g.font='bold 24px sans-serif';g.fillText('ROAD TRIP',0,-27);g.fillText('★  ★  ★',0,53);g.font='bold 49px Georgia';g.fillText('USA',0,22);g.resetTransform();g.textAlign='left';
}
