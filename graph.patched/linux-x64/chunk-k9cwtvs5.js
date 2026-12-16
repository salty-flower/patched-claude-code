// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ok,eNi,VCs,qCs,Lxo}from"./chunk-sqsw5wh7.js";function a(e){return e?.type==="MemberExpression"?!e.computed&&a(e.property):e?.type==="Identifier"?e.name==="Shader":e?.type==="Literal"&&e.value==="Shader"}function V3a(e){let o=[];return ok(e,({node:t})=>{if(t.type!=="CallExpression")return;let{callee:r}=t,[i,s]=t.arguments,p=r.type==="Identifier"&&r.name===qCs,n=a(r)?i:p&&a(i)?s:void 0;if(n?.type==="ObjectExpression"&&eNi(n))o.push(VCs(t,n))}),o.toSorted((t,r)=>r.at.start-t.at.start)}function h2d(e){let o=new Set,t=[];for(let[r,{scanned:i}]of e.files)for(let s of V3a(i.program)){let p="problem"in s?s:Lxo({spelled:s.spelled,file:r,root:e.root});if("module"in p)o.add(p.module);else{let n=p.problem.replace("Client","Shader").replace(/surface module's|\("\.\/board\.tsx"\)$/g,(l)=>l.startsWith("(")?'("./sky.ts")':"shader's");t.push(i.refuse(s.at,n).message)}}return{modules:[...o].sort(),problems:t}}
export{V3a,h2d};
