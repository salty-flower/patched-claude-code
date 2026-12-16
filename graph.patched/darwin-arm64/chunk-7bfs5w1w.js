// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{O,EF}from"./chunk-9vf5ftvd.js";import{n,C,B,x,u,ct}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{Pta,E4l,_Ut}from"./chunk-0wfwmh0y.js";var Tta=f(()=>x(u({file:n(),line:ct([C(),n()]).nullish(),summary:n(),failure_scenario:n().nullish(),severity:n().transform((s)=>s.trim().toLowerCase().replace(/[-\s]+/g,"_")).pipe(B(_Ut)).optional().catch(void 0)})));function g4l(s){let o=Tta().safeParse(s);if(!o.success)return;if(o.data.length===0)return"Code review found no issues.";let i=[..._Ut,void 0].map((e)=>o.data.filter((t)=>t.severity===e)),r=i.flat(),l=r.map((e,t)=>{let p=e.line?`${e.file}:${e.line}`:e.file,y=e.failure_scenario?`

${E4l} ${e.failure_scenario}`:"",a=`${t+1}. `,h=e.severity?`${Pta[e.severity]} `:"";return EF(`${a}${h}\`${p}\`: ${e.summary}${y}`).replace(/\n(?=[^\n])/g,`
${" ".repeat(a.length)}`)}),c=i.flatMap(([e,...t])=>e?[`${t.length+1} ${e.severity?Pta[e.severity]:"with no severity"}`]:[]),m=r.length===1?"":r.some((e)=>e.severity)?` (${c.join(", ")})`:", most severe first";return`${r.length} ${O(r.length,"finding")}${m}:

${l.join(`

`)}`}
export{Tta,g4l};
