import {dimensions} from './stickers-model.js?v=0.8.15';
function rounded(c,x,y,w,h,r){c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,Math.min(r,h/2,w/2));else c.rect(x,y,w,h);}
function words(c,l,w,h,ink='#fff',outline=false){
 const size=Math.max(1,Math.min(h*.42,w*.18));c.font='900 '+size+'px '+l.font;c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;c.lineJoin='round';
 if(outline){c.strokeStyle='#111827';c.lineWidth=size*.12;c.strokeText(l.text,0,l.subtitle?-h*.12:0,w*.88);}
 c.fillText(l.text,0,l.subtitle?-h*.12:0,w*.88);
 if(l.subtitle){c.font='600 '+Math.max(1,h*.17)+'px '+l.font;c.fillText(l.subtitle,0,h*.23,w*.88);}
}
export function drawSticker(c,l,w,h,images=new Map()){
 const d=dimensions(l,w,h),a=d.w,b=d.h,x=-a/2,y=-b/2;c.save();c.translate(w*l.x/100,h*l.y/100);c.rotate(l.rotation*Math.PI/180);c.scale(l.mirror?-1:1,1);c.globalAlpha=l.opacity;
 c.lineJoin='round';c.lineCap='round';
 if(l.style==='image'||l.style==='artwork'){const img=images.get(l.style==='artwork'?l.asset:l.image);if(img?.naturalWidth)c.drawImage(img,x,y,a,b);}
 else if(l.style==='text'){words(c,l,a,b,l.color,true);}
 else if(l.style==='neon'){c.fillStyle='#192137';rounded(c,x,y,a,b,b*.2);c.fill();c.strokeStyle=l.color;c.lineWidth=b*.045;c.stroke();c.shadowColor=l.color;c.shadowBlur=b*.12;words(c,l,a,b,'#fff');}
 else if(l.style==='stamp'){c.fillStyle='#fff4d9';rounded(c,x,y,a,b,b*.06);c.fill();c.strokeStyle=l.color;c.lineWidth=b*.045;c.stroke();c.setLineDash([b*.08,b*.045]);rounded(c,x+b*.1,y+b*.1,a-b*.2,b*.8,b*.04);c.stroke();c.setLineDash([]);words(c,l,a,b,l.color);}
 else if(l.style==='badge'){c.beginPath();c.moveTo(-a*.47,-b*.44);c.quadraticCurveTo(0,-b*.34,a*.47,-b*.44);c.lineTo(a*.43,b*.12);c.quadraticCurveTo(a*.32,b*.38,0,b*.5);c.quadraticCurveTo(-a*.32,b*.38,-a*.43,b*.12);c.closePath();c.fillStyle=l.color;c.fill();c.strokeStyle='#fff6dc';c.lineWidth=b*.055;c.stroke();words(c,l,a*.88,b*.74);}
 else if(l.style==='retro'){c.fillStyle='#fff0ce';rounded(c,x,y,a,b,b*.08);c.fill();c.fillStyle=l.color;rounded(c,x+b*.045,y+b*.045,a-b*.09,b*.91,b*.065);c.fill();c.strokeStyle='#f6d49d';c.lineWidth=b*.025;c.beginPath();c.moveTo(x+b*.12,y+b*.13);c.lineTo(-x-b*.12,y+b*.13);c.moveTo(x+b*.12,-y-b*.13);c.lineTo(-x-b*.12,-y-b*.13);c.stroke();words(c,l,a,b,'#fff0ce');}
 else{c.fillStyle=l.color;rounded(c,x,y,a,b,b*.1);c.fill();c.strokeStyle='#fff';c.lineWidth=b*.04;c.stroke();if(l.style==='road'){rounded(c,x+b*.07,y+b*.07,a-b*.14,b*.86,b*.05);c.stroke();}words(c,l,a,b);}
 c.restore();
}
export function drawStickers(c,layers,w,h,images){for(const l of layers)drawSticker(c,l,w,h,images);}
export function drawSelection(c,l,w,h){
 if(!l)return;const d=dimensions(l,w,h);c.save();c.translate(w*l.x/100,h*l.y/100);c.rotate(l.rotation*Math.PI/180);c.lineWidth=Math.max(1.5,Math.min(w,h)*.003);c.strokeStyle='#fff';c.setLineDash([6,4]);c.strokeRect(-d.w/2,-d.h/2,d.w,d.h);c.strokeStyle='#151515';c.lineDashOffset=6;c.strokeRect(-d.w/2,-d.h/2,d.w,d.h);c.restore();
}
