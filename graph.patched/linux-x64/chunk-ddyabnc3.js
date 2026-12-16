// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{de}from"./chunk-c1yw9ee7.js";import{yt,S}from"./chunk-v1kyay09.js";import{OHe}from"./chunk-z3f3eky3.js";import{Ld}from"./chunk-rjcdbnnr.js";import{Fv}from"./chunk-hafrkqe9.js";import{Voo,SJl}from"./chunk-x5823tb0.js";import{randomUUID as c}from"crypto";var f="<!-- dataviz-callout -->",g="tengu_tingly_petal",p=16,e=()=>"",i;function yql(t){e=t}async function BBo(t,r=c()){if(t!==void 0&&Fv("artifact_design_cards",yt(t),t)&&S(g,!1)===!0){let{CONTRACT_MD:s,dealDesignGuide:d}=await import("./chunk-fmbyv6em.js"),l=OHe()?`Thumbnail (optional): ${Voo}

`:"",o=`${s}
${l}${d(r)}`,{drawnDesignBodies:n}=de();n.set(r,o);for(let m of[...n.keys()].slice(0,-p))n.delete(m);return o}let{SKILL_MD:a}=await import("./chunk-2be8qe84.js");return i=SJl(Ld(a).content.trimStart().replace(f,()=>e())),i}function Sql(t){return de().drawnDesignBodies.get(t??"")??i}
export{yql,BBo,Sql};
