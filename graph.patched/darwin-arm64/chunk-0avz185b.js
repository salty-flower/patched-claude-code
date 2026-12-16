// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{G}from"./chunk-kznr7yj4.js";import{To}from"./chunk-fq96j556.js";import{j}from"./chunk-q3r3pmdc.js";async function Pge(){try{let s=t();if(s.length>0)await Promise.race([Promise.allSettled(s),G(200)]),s.length=0;let[{settle1PEventLoggingBeforeExit:e,shutdown1PEventLogging:r},{shutdownDatadog:n},{shutdownErrorTracking:a}]=await Promise.all([import("./chunk-2s2qextr.js"),import("./chunk-m4eyebc7.js"),import("./chunk-ew9y5sv6.js")]),i=e(),c=[r(),n(),a()];await Promise.race([Promise.all(c),G(500)]),await i}catch{}}class o{tasks=[]}var u=new j(()=>new o);function t(){return To(u).tasks}function Cdr(s){t().push(s.catch(()=>{}))}
export{Pge,Cdr};
