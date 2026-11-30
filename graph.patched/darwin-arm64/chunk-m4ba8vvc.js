// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,de,Oh,u,xe}from"./chunk-e8dbbm3k.js";import{s}from"./chunk-e49737k9.js";import{_,Z}from"./chunk-7f9wwz2z.js";import{ut}from"./chunk-fapcxpyn.js";import{p}from"./chunk-9d17dr18.js";import{ef}from"./chunk-nrrqg1hm.js";var fea="CheckAgainstSchema",pea=p(()=>xe({schema:Oh(),value:de()})),a=p(()=>u({invalid:o().optional(),mismatch:o().optional()}));async function $2l(e,t){let{cmd:r,prefixArgs:n}=ef({pinToCurrentBinary:!0}),{stdout:i,code:c}=await ut(r,[...n,"--check-against-schema"],{cwd:"/",env:{HOME:"/nonexistent",PATH:s.PATH,NODE_ENV:"production",USER_TYPE:"external"},extendEnv:!1,input:_(pea().parse(e)),abortSignal:t,timeout:30000,maxBuffer:1e5,killOutright:!0});if(c!==0)throw Error("The value could not be checked in the tool container.");return{summary:"Checked a value",output:a().parse(Z(i))}}
export{fea,pea,$2l};
