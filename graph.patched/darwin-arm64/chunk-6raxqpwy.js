// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-nr4akrds.js";import{Itn}from"./chunk-ceg4bkem.js";import{qqr,kAa}from"./chunk-872997pb.js";import{v}from"./chunk-shk5kwby.js";import{randomUUID as p}from"crypto";function Eua(e){let o=kAa(e,qqr(e,e));return o===null?e:[...e,n(o)]}function ZJl(e,o){let r=s(e),a=v([...r.ended??[],...o]);return[...e,n(a.length>0?{...r,ended:a}:r)]}var Qqs=(e)=>n(s(e)),s=(e)=>kAa(e,qqr(e,e))??{type:"session_cron_carry",tasks:[]};function eQl(e){return Itn.subscribe(()=>{try{e.append(Qqs(e.getSnapshot()))}catch(o){t(`[loop] cancel note not written: ${o instanceof Error?o.name:"unknown"}`,{level:"error"})}})}var n=(e)=>({attachment:e,type:"attachment",uuid:p(),timestamp:new Date().toISOString()});
export{Eua,ZJl,Qqs,eQl};
