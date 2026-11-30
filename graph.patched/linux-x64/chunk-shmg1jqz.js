// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ur}from"./chunk-kpsx6rkm.js";import{G}from"./chunk-knv8t9y0.js";import{j}from"./chunk-0e40zycy.js";async function Pne(){try{let s=t();if(s.length>0)await Promise.race([Promise.allSettled(s),G(200)]),s.length=0;let[{settle1PEventLoggingBeforeExit:e,shutdown1PEventLogging:r},{shutdownDatadog:n},{shutdownErrorTracking:a}]=await Promise.all([import("./chunk-y0wjzvpw.js"),import("./chunk-tcts71bk.js"),import("./chunk-85xt7e8k.js")]),i=e(),c=[r(),n(),a()];await Promise.race([Promise.all(c),G(500)]),await i}catch{}}class o{tasks=[]}var u=new j(()=>new o);function t(){return Ur(u).tasks}function pNr(s){t().push(s.catch(()=>{}))}
export{Pne,pNr};
