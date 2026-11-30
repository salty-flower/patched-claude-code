// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Wo}from"./chunk-bhankhfx.js";import{G}from"./chunk-55jjwvba.js";import{W}from"./chunk-acvdgrxm.js";async function jne(){try{let s=t();if(s.length>0)await Promise.race([Promise.allSettled(s),G(200)]),s.length=0;let[{settle1PEventLoggingBeforeExit:e,shutdown1PEventLogging:r},{shutdownDatadog:n},{shutdownErrorTracking:a}]=await Promise.all([import("./chunk-e4x10n51.js"),import("./chunk-5fefpy17.js"),import("./chunk-9ngysn3p.js")]),i=e(),c=[r(),n(),a()];await Promise.race([Promise.all(c),G(500)]),await i}catch{}}class o{tasks=[]}var u=new W(()=>new o);function t(){return Wo(u).tasks}function aFo(s){t().push(s.catch(()=>{}))}
export{jne,aFo};
