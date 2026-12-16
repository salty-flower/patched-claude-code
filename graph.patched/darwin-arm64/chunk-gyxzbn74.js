// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,ce,_m,u,Me}from"./chunk-sdc2yvh4.js";import{r}from"./chunk-3sgya0kt.js";import{_,ee}from"./chunk-nr4akrds.js";import{ut}from"./chunk-raph4zjg.js";import{f}from"./chunk-m9cwgt3r.js";import{Jc}from"./chunk-y3apbmfm.js";import{WEe}from"./chunk-wgxmwav2.js";var qXa="CheckAgainstSchema",YXa=f(()=>Me({schema:_m(),value:ce()})),t=2*WEe,m=f(()=>u({invalid:n().max(t).optional(),mismatch:n().max(t).optional()}));async function QKd(e,o){let{cmd:i,prefixArgs:c}=Jc({pinToCurrentBinary:!0}),{stdout:s,code:a}=await ut(i,[...c,"--check-against-schema"],{cwd:"/",env:{HOME:"/nonexistent",PATH:r.PATH,NODE_ENV:"production",USER_TYPE:"external"},extendEnv:!1,input:_(YXa().parse(e)),abortSignal:o,timeout:30000,maxBuffer:1e5,killOutright:!0});if(a!==0)throw Error("The value could not be checked in the tool container.");return{summary:"Checked a value",output:m().parse(ee(s))}}
export{qXa,YXa,QKd};
