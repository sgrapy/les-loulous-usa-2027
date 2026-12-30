import {normalizeLayers,MAX_PROJECT_CHARS} from './stickers-model.js?v=0.8.14';
export const RANGES=Object.freeze({
 brightness:[-100,100],exposure:[-100,100],contrast:[-100,100],saturation:[-100,100],vibrance:[-100,100],temperature:[-100,100],tint:[-100,100],highlights:[-100,100],shadows:[-100,100],whites:[-100,100],blacks:[-100,100],sharpness:[0,100],grain:[0,100],vignette:[0,100],blur:[0,100],straighten:[-15,15],left:[0,80],right:[0,80],top:[0,80],bottom:[0,80],textSize:[2,15],textX:[0,100],textY:[0,100],border:[0,10]});
export const RATIOS={'free':0,'1:1':1,'4:5':4/5,'9:16':9/16,'16:9':16/9,'3:2':1.5,'4:3':4/3};
export const PRESETS={
 Original:{},'Noir et blanc':{saturation:-100,contrast:15},'Sépia':{saturation:-78,temperature:35,tint:8},'Vintage 1950':{saturation:-35,contrast:-12,temperature:25,grain:18},'Vintage 1970':{temperature:35,saturation:-20,grain:25,vignette:15},'Pellicule argentique':{contrast:18,grain:22,vignette:12},'Cinéma américain':{contrast:18,saturation:-12,temperature:-10},'Western':{temperature:35,saturation:-25,contrast:17},'Route 66':{temperature:20,saturation:13,vignette:16},'Désert du Nevada':{temperature:38,highlights:-15,saturation:8},'Las Vegas néon':{saturation:45,contrast:20,tint:18},'Hollywood glamour':{brightness:9,highlights:-12,contrast:10},'Californie ensoleillée':{temperature:18,saturation:20,brightness:10},'Pacific Northwest':{temperature:-16,saturation:10,shadows:12},'Forêt crépusculaire':{temperature:-28,saturation:-24,contrast:18},'Golden hour':{temperature:42,highlights:12,vibrance:15},'Blue hour':{temperature:-42,brightness:-9,tint:8},'Coucher de soleil':{temperature:30,saturation:28,highlights:-10},'Couleurs froides':{temperature:-35},'Couleurs chaudes':{temperature:35},'Contraste dramatique':{contrast:45,shadows:-20,highlights:15}};
export const defaults=()=>({...Object.fromEntries(Object.keys(RANGES).map(k=>[k,0])),textSize:6,textX:50,textY:85,ratio:'free',rotation:0,flipX:false,flipY:false,text:'',color:'#ffffff',borderColor:'#ffffff',font:'sans-serif',logo:false,stickers:[]});
const finite=(v,min,max,d)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):d;
export function normalize(raw={}){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('PROJET_INVALIDE');
 const d=defaults();for(const [k,[a,b]] of Object.entries(RANGES))d[k]=finite(raw[k],a,b,d[k]);
 if(d.left+d.right>90)d.right=90-d.left;if(d.top+d.bottom>90)d.bottom=90-d.top;
 d.rotation=[0,90,180,270].includes(raw.rotation)?raw.rotation:0;
 d.ratio=Object.hasOwn(RATIOS,raw.ratio)?raw.ratio:'free';
 for(const key of ['flipX','flipY','logo'])d[key]=raw[key]===true;
 d.text=typeof raw.text==='string'?raw.text.slice(0,160).replace(/[\r\n]/g,' '):'';
 for(const k of ['color','borderColor'])if(/^#[0-9a-f]{6}$/i.test(raw[k]))d[k]=raw[k];
 if(['sans-serif','serif','monospace'].includes(raw.font))d.font=raw.font;
 d.stickers=normalizeLayers(raw.stickers);
 return d;
}
export function geometry(w,h,raw,maxSide=2560){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1||!Number.isFinite(maxSide)||maxSide<1)throw Error('DIMENSIONS');
 const s=normalize(raw);let x=w*s.left/100,y=h*s.top/100,cw=w*(100-s.left-s.right)/100,ch=h*(100-s.top-s.bottom)/100;
 const swapped=s.rotation%180!==0, ratio=RATIOS[s.ratio];if(ratio){const r=swapped?1/ratio:ratio;if(cw/ch>r){const newW=ch*r;x+=(cw-newW)/2;cw=newW;}else{const newH=cw/r;y+=(ch-newH)/2;ch=newH;}}
 const ow=swapped?ch:cw,oh=swapped?cw:ch,scale=Math.min(1,maxSide/Math.max(ow,oh));
 return {x,y,cw,ch,width:Math.max(1,Math.round(ow*scale)),height:Math.max(1,Math.round(oh*scale))};
}
export function applyPreset(raw,name){if(!Object.hasOwn(PRESETS,name))return normalize(raw);const base=normalize(raw);for(const k of Object.keys(RANGES).slice(0,15))base[k]=0;return normalize({...base,...PRESETS[name]});}
export function projectJSON(settings){return JSON.stringify({format:'loulous-retouche',version:3,settings:normalize(settings)},null,2);}
export function readProject(str){if(typeof str!=='string'||str.length>MAX_PROJECT_CHARS)throw Error('PROJET_INVALIDE');const p=JSON.parse(str);if(p?.format!=='loulous-retouche'||![1,2,3].includes(p?.version)||!p.settings||typeof p.settings!=='object'||Array.isArray(p.settings))throw Error('PROJET_INVALIDE');return normalize(p.settings);}
export class History{
 constructor(initial=defaults()){this.values=[normalize(initial)];this.index=0;}
 get value(){return this.values[this.index];}
 get canUndo(){return this.index>0;}
 get canRedo(){return this.index<this.values.length-1;}
 push(s){s=normalize(s);if(JSON.stringify(s)===JSON.stringify(this.value))return;this.values=this.values.slice(0,this.index+1);this.values.push(s);if(this.values.length>60)this.values.shift();this.index=this.values.length-1;}
 undo(){if(this.canUndo)this.index--;return this.value;}
 redo(){if(this.canRedo)this.index++;return this.value;}
}
