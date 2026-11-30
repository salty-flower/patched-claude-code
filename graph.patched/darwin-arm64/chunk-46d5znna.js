// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-7f9wwz2z.js";import{nWt}from"./chunk-nzqcbgje.js";import{Mhr,RPi}from"./chunk-yc52gktf.js";import{R}from"./chunk-hb5923nq.js";import{randomUUID as p}from"crypto";function fSi(e){let o=RPi(e,Mhr(e,e));return o===null?e:[...e,n(o)]}function gXa(e,o){let r=s(e),a=R([...r.ended??[],...o]);return[...e,n(a.length>0?{...r,ended:a}:r)]}var Nas=(e)=>n(s(e)),s=(e)=>RPi(e,Mhr(e,e))??{type:"session_cron_carry",tasks:[]};function _Xa(e){return nWt.subscribe(()=>{try{e.append(Nas(e.getSnapshot()))}catch(o){t(`[loop] cancel note not written: ${o instanceof Error?o.name:"unknown"}`,{level:"error"})}})}var n=(e)=>({attachment:e,type:"attachment",uuid:p(),timestamp:new Date().toISOString()});
export{fSi,gXa,Nas,_Xa};
