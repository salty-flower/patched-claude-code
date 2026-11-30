// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{At}from"./chunk-rtrpjy8e.js";import{jgt}from"./chunk-2zpkqm46.js";import{Bkt,VX}from"./chunk-ffzy7kva.js";import{jf,QFr,h7}from"./chunk-xfkbwme5.js";import{me}from"./chunk-qqdsv32d.js";var A="tengu_temporal_nautilus",k=/[\v\f\r\x1c-\x1e\u0085\u2028\u2029](?=[^\n])/g,d=20,B=65536,E=/[\p{Zs}\u2800]/gu;function f(){return{furtherBreaks:d,inlineMarkChars:B,marksRanOut:!1}}function _xe(){return me(A,{safe:!0})}function p(r){let t=r.charCodeAt(0);return(t>=128||t===91)&&QFr(jf(r)).replace(E," ").startsWith(VX)?r.replace("[","\uFFFD"):r}function w(r,t){let e=p(r);if(e.search(k)===-1)return[e];let n="",s=0,i=0,o=Bkt;for(let{index:a}of e.matchAll(k)){let R=e.slice(s,a+1),c=h(R),u=i===0||t.furtherBreaks>0;if(i>0&&(a>=jgt||!u&&t.inlineMarkChars<=0)){t.marksRanOut=!0;break}if(c>o&&o<Bkt)n=m(n),o=Bkt;if(u&&i>0)t.furtherBreaks--;if(!u)t.inlineMarkChars-=VX.length;let g=u||c+VX.length>o;n+=`${R}${g?`
`:""}${VX}`,o=g?Bkt:o-c-VX.length,i++,s=a+1}let l=e.slice(s);if(h(l)>o&&o<Bkt)n=m(n);return`${n}${l}`.split(`
`)}function h(r){return r.length+7*At(r,"\t")}function m(r){return`${r.slice(0,-VX.length)}
${VX}`}function _(r,t){return r.split(`
`).flatMap((e)=>w(e,t)).join(`
`)}function yxe(r,t=_xe()){return t?_(r,f()):r}function Nit(r,t=_xe()){if(!t)return h7(r);let e=f(),n=_(r,e);return e.marksRanOut||h7(r)||n!==r&&h7(n)}function C1t(r){if(!_xe())return r;let t=f(),e=r.lines.flatMap((n)=>n.startsWith("+")?w(n.slice(1),t).map((s)=>`+${s}`):[`${n.charAt(0)}${p(n.slice(1))}`]);return{...r,lines:e,rowsBroken:!0}}
export{_xe,yxe,Nit,C1t};
