// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{re}from"./chunk-j80pkvtw.js";import{o1o,w}from"./chunk-0sar3p2s.js";import{mfe}from"./chunk-qncxj2f3.js";import{Yd}from"./chunk-9aesj5mt.js";import{pNn,MJa}from"./chunk-77kqrjns.js";import{randomUUID as c}from"crypto";var f="<!-- dataviz-callout -->",u="tengu_tingly_petal",g=16,e=()=>"",o;function dqa(t){e=t}async function iuo(t,i=c()){if(t!==void 0&&o1o(t)&&w(u,!1)===!0){let{CONTRACT_MD:s,dealDesignGuide:d}=await import("./chunk-evptbndf.js"),l=mfe()?`Thumbnail (optional): ${pNn}

`:"",r=`${s}
${l}${d(i)}`,{drawnDesignBodies:n}=re();n.set(i,r);for(let m of[...n.keys()].slice(0,-g))n.delete(m);return r}let{SKILL_MD:a}=await import("./chunk-bt347jr3.js");return o=MJa(Yd(a).content.trimStart().replace(f,()=>e())),o}function cqa(t){return re().drawnDesignBodies.get(t??"")??o}
export{dqa,iuo,cqa};
