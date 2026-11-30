// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,de,$h,u,xe}from"./chunk-j7rrrdnv.js";import{s}from"./chunk-xc5r471z.js";import{_,Z}from"./chunk-625sh1p3.js";import{ut}from"./chunk-q49b1dcn.js";import{p}from"./chunk-qrtx2q6a.js";import{Qu}from"./chunk-y210dsjm.js";var kQi="CheckAgainstSchema",EQi=p(()=>xe({schema:$h(),value:de()})),a=p(()=>u({invalid:r().optional(),mismatch:r().optional()}));async function Tjl(e,t){let{cmd:o,prefixArgs:n}=Qu({pinToCurrentBinary:!0}),{stdout:i,code:c}=await ut(o,[...n,"--check-against-schema"],{cwd:"/",env:{HOME:"/nonexistent",PATH:s.PATH,NODE_ENV:"production",USER_TYPE:"external"},extendEnv:!1,input:_(EQi().parse(e)),abortSignal:t,timeout:30000,maxBuffer:1e5,killOutright:!0});if(c!==0)throw Error("The value could not be checked in the tool container.");return{summary:"Checked a value",output:a().parse(Z(i))}}
export{kQi,EQi,Tjl};
