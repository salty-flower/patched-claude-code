// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{oe}from"./chunk-c2vd9y8r.js";import{dUr,w}from"./chunk-6bm6jz2w.js";import{Que}from"./chunk-bf1f5m44.js";import{qd}from"./chunk-757mw3zq.js";import{BHn,W7a}from"./chunk-fhz5ph50.js";import{randomUUID as c}from"crypto";var f="<!-- dataviz-callout -->",u="tengu_tingly_petal",g=16,e=()=>"",o;function yVa(t){e=t}async function kcr(t,i=c()){if(t!==void 0&&dUr(t)&&w(u,!1)===!0){let{CONTRACT_MD:s,dealDesignGuide:d}=await import("./chunk-d3kf77vd.js"),l=Que()?`Thumbnail (optional): ${BHn}

`:"",r=`${s}
${l}${d(i)}`,{drawnDesignBodies:n}=oe();n.set(i,r);for(let m of[...n.keys()].slice(0,-g))n.delete(m);return r}let{SKILL_MD:a}=await import("./chunk-0xe04kfd.js");return o=W7a(qd(a).content.trimStart().replace(f,()=>e())),o}function SVa(t){return oe().drawnDesignBodies.get(t??"")??o}
export{yVa,kcr,SVa};
