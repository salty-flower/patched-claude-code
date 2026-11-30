// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Dw,p1s,Y$o,X$o,r$r}from"./chunk-ack0by1v.js";function a(e){return e?.type==="MemberExpression"?!e.computed&&a(e.property):e?.type==="Identifier"?e.name==="Shader":e?.type==="Literal"&&e.value==="Shader"}function fQi(e){let s=[];return Dw(e,({node:t})=>{if(t.type!=="CallExpression")return;let{callee:r}=t,[i,o]=t.arguments,n=r.type==="Identifier"&&r.name===X$o,p=a(r)?i:n&&a(i)?o:void 0;if(p?.type==="ObjectExpression"&&p1s(p))s.push(Y$o(t,p))}),s.toSorted((t,r)=>r.at.start-t.at.start)}function O1l(e){let s=new Set,t=[];for(let[r,{scanned:i}]of e.files)for(let o of fQi(i.program)){let n="problem"in o?o:r$r({spelled:o.spelled,file:r,root:e.root});if("module"in n)s.add(n.module);else{let p=n.problem.replace("Client","Shader").replace(/surface module's|\("\.\/board\.tsx"\)$/g,(l)=>l.startsWith("(")?'("./sky.ts")':"shader's");t.push(i.refuse(o.at,p).message)}}return{modules:[...s].sort(),problems:t}}
export{fQi,O1l};
