// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{W}from"./chunk-085g9rp2.js";import{Ao}from"./chunk-jrabtc4a.js";import{G}from"./chunk-8fptgj7w.js";async function Ege(){try{let s=t();if(s.length>0)await Promise.race([Promise.allSettled(s),W(200)]),s.length=0;let[{settle1PEventLoggingBeforeExit:e,shutdown1PEventLogging:r},{shutdownDatadog:n},{shutdownErrorTracking:a}]=await Promise.all([import("./chunk-gd16jhk2.js"),import("./chunk-x7k4j8e5.js"),import("./chunk-36gvtg70.js")]),i=e(),c=[r(),n(),a()];await Promise.race([Promise.all(c),W(500)]),await i}catch{}}class o{tasks=[]}var u=new G(()=>new o);function t(){return Ao(u).tasks}function Far(s){t().push(s.catch(()=>{}))}
export{Ege,Far};
