// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-6h7haswc.js";import{Ben}from"./chunk-tbz6ncr9.js";import{f6r,$wa}from"./chunk-e7v5b1rc.js";import{C}from"./chunk-sk87xpes.js";import{randomUUID as p}from"crypto";function Bla(e){let o=$wa(e,f6r(e,e));return o===null?e:[...e,n(o)]}function F9l(e,o){let r=s(e),a=C([...r.ended??[],...o]);return[...e,n(a.length>0?{...r,ended:a}:r)]}var L4s=(e)=>n(s(e)),s=(e)=>$wa(e,f6r(e,e))??{type:"session_cron_carry",tasks:[]};function $9l(e){return Ben.subscribe(()=>{try{e.append(L4s(e.getSnapshot()))}catch(o){t(`[loop] cancel note not written: ${o instanceof Error?o.name:"unknown"}`,{level:"error"})}})}var n=(e)=>({attachment:e,type:"attachment",uuid:p(),timestamp:new Date().toISOString()});
export{Bla,F9l,L4s,$9l};
