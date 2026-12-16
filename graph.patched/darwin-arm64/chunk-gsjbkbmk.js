// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ak,JFi,kHs,AHs,Fxo}from"./chunk-ve8sftfs.js";function a(e){return e?.type==="MemberExpression"?!e.computed&&a(e.property):e?.type==="Identifier"?e.name==="Shader":e?.type==="Literal"&&e.value==="Shader"}function FYa(e){let o=[];return ak(e,({node:t})=>{if(t.type!=="CallExpression")return;let{callee:r}=t,[i,s]=t.arguments,p=r.type==="Identifier"&&r.name===AHs,n=a(r)?i:p&&a(i)?s:void 0;if(n?.type==="ObjectExpression"&&JFi(n))o.push(kHs(t,n))}),o.toSorted((t,r)=>r.at.start-t.at.start)}function l4d(e){let o=new Set,t=[];for(let[r,{scanned:i}]of e.files)for(let s of FYa(i.program)){let p="problem"in s?s:Fxo({spelled:s.spelled,file:r,root:e.root});if("module"in p)o.add(p.module);else{let n=p.problem.replace("Client","Shader").replace(/surface module's|\("\.\/board\.tsx"\)$/g,(l)=>l.startsWith("(")?'("./sky.ts")':"shader's");t.push(i.refuse(s.at,n).message)}}return{modules:[...o].sort(),problems:t}}
export{FYa,l4d};
