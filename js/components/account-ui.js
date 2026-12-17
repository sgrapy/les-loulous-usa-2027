import { create } from '../utils/dom.js?v=0.6.12';

export const field=(labelText,tag,options={})=>{
 const label=create('label','account-field',labelText),control=create(tag,'account-control');
 for(const [k,v] of Object.entries(options))control[k]=v;
 label.append(control);return [label,control];
};
export function selectField(labelText,choices,value){
 const [label,control]=field(labelText,'select');
 for(const [key,text] of choices){const o=create('option','',text);o.value=key;control.append(o)}
 control.value=value;return [label,control]
}
export function button(label,fn,cls='btn'){const b=create('button',cls,label);b.type='button';b.onclick=fn;return b}
export function section(box,title,desc){const h=create('div','module-heading');h.append(create('h2','',title),create('p','',desc));box.append(h);const card=create('div','account-panel');box.append(card);return card}
export function statusNode(){const p=create('p','form-message');p.setAttribute('role','status');return p}
