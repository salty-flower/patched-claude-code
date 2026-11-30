// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,M,Qb,u}from"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";import{bs}from"./chunk-ek5mc0ec.js";var Kh=bs({kind:"local_jsx",payload:p(()=>u({nodeId:o(),commandName:o(),immediate:M(),hidesPrompt:M(),holdsQueue:M().optional()})),result:p(()=>Qb()),default:null,userInvoked:!0,hideWhile:[]}),t=p(()=>u({holdsQueue:M().optional()}));function Sir(a){return a.open.some((e)=>e.kind===Kh.kind&&t().safeParse(e.payload).data?.holdsQueue!==!1)}var cSi=new Set(["rate-limit-options","pro-trial-expired"]);
export{Kh,Sir,cSi};
