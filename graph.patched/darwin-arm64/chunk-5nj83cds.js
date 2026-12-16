// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{de}from"./chunk-rv7c80y7.js";import{yt,S}from"./chunk-zcwbv349.js";import{W0e}from"./chunk-ban7p5s1.js";import{Dd}from"./chunk-j18apzjc.js";import{FE}from"./chunk-kqgq39p5.js";import{Oro,DZl}from"./chunk-jgdttka6.js";import{randomUUID as c}from"crypto";var f="<!-- dataviz-callout -->",g="tengu_tingly_petal",p=16,e=()=>"",i;function FKl(t){e=t}async function WBo(t,r=c()){if(t!==void 0&&FE("artifact_design_cards",yt(t),t)&&S(g,!1)===!0){let{CONTRACT_MD:s,dealDesignGuide:d}=await import("./chunk-cevnj3a2.js"),l=W0e()?`Thumbnail (optional): ${Oro}

`:"",o=`${s}
${l}${d(r)}`,{drawnDesignBodies:n}=de();n.set(r,o);for(let m of[...n.keys()].slice(0,-p))n.delete(m);return o}let{SKILL_MD:a}=await import("./chunk-j103h4hv.js");return i=DZl(Dd(a).content.trimStart().replace(f,()=>e())),i}function $Kl(t){return de().drawnDesignBodies.get(t??"")??i}
export{FKl,WBo,$Kl};
