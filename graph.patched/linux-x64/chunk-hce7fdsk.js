// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{At}from"./chunk-ep78artf.js";import{Tgt}from"./chunk-xv20h9sv.js";import{kkt,HX}from"./chunk-q8haarnk.js";import{jf,zNo,s7}from"./chunk-gf0605gv.js";import{he}from"./chunk-gfea5xef.js";var A="tengu_temporal_nautilus",k=/[\v\f\r\x1c-\x1e\u0085\u2028\u2029](?=[^\n])/g,d=20,B=65536,E=/[\p{Zs}\u2800]/gu;function f(){return{furtherBreaks:d,inlineMarkChars:B,marksRanOut:!1}}function oxe(){return he(A,{safe:!0})}function p(r){let t=r.charCodeAt(0);return(t>=128||t===91)&&zNo(jf(r)).replace(E," ").startsWith(HX)?r.replace("[","\uFFFD"):r}function w(r,t){let e=p(r);if(e.search(k)===-1)return[e];let n="",s=0,i=0,o=kkt;for(let{index:a}of e.matchAll(k)){let R=e.slice(s,a+1),c=h(R),u=i===0||t.furtherBreaks>0;if(i>0&&(a>=Tgt||!u&&t.inlineMarkChars<=0)){t.marksRanOut=!0;break}if(c>o&&o<kkt)n=m(n),o=kkt;if(u&&i>0)t.furtherBreaks--;if(!u)t.inlineMarkChars-=HX.length;let g=u||c+HX.length>o;n+=`${R}${g?`
`:""}${HX}`,o=g?kkt:o-c-HX.length,i++,s=a+1}let l=e.slice(s);if(h(l)>o&&o<kkt)n=m(n);return`${n}${l}`.split(`
`)}function h(r){return r.length+7*At(r,"\t")}function m(r){return`${r.slice(0,-HX.length)}
${HX}`}function _(r,t){return r.split(`
`).flatMap((e)=>w(e,t)).join(`
`)}function sxe(r,t=oxe()){return t?_(r,f()):r}function bit(r,t=oxe()){if(!t)return s7(r);let e=f(),n=_(r,e);return e.marksRanOut||s7(r)||n!==r&&s7(n)}function sBt(r){if(!oxe())return r;let t=f(),e=r.lines.flatMap((n)=>n.startsWith("+")?w(n.slice(1),t).map((s)=>`+${s}`):[`${n.charAt(0)}${p(n.slice(1))}`]);return{...r,lines:e,rowsBroken:!0}}
export{oxe,sxe,bit,sBt};
