// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{O,wF}from"./chunk-s91452mx.js";import{n,T,B,P,u,ct}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";import{VZi,rVl,VUt}from"./chunk-0dyew9zn.js";var $Zi=f(()=>P(u({file:n(),line:ct([T(),n()]).nullish(),summary:n(),failure_scenario:n().nullish(),severity:n().transform((s)=>s.trim().toLowerCase().replace(/[-\s]+/g,"_")).pipe(B(VUt)).optional().catch(void 0)})));function XKl(s){let o=$Zi().safeParse(s);if(!o.success)return;if(o.data.length===0)return"Code review found no issues.";let i=[...VUt,void 0].map((e)=>o.data.filter((t)=>t.severity===e)),r=i.flat(),l=r.map((e,t)=>{let p=e.line?`${e.file}:${e.line}`:e.file,y=e.failure_scenario?`

${rVl} ${e.failure_scenario}`:"",a=`${t+1}. `,h=e.severity?`${VZi[e.severity]} `:"";return wF(`${a}${h}\`${p}\`: ${e.summary}${y}`).replace(/\n(?=[^\n])/g,`
${" ".repeat(a.length)}`)}),c=i.flatMap(([e,...t])=>e?[`${t.length+1} ${e.severity?VZi[e.severity]:"with no severity"}`]:[]),m=r.length===1?"":r.some((e)=>e.severity)?` (${c.join(", ")})`:", most severe first";return`${r.length} ${O(r.length,"finding")}${m}:

${l.join(`

`)}`}
export{$Zi,XKl};
