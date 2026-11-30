// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-625sh1p3.js";import{_1t}from"./chunk-cdfd5f7r.js";import{Tmo,Hxi}from"./chunk-bqhgd24a.js";import{R}from"./chunk-5kq44zrd.js";import{randomUUID as p}from"crypto";function Xgi(e){let o=Hxi(e,Tmo(e,e));return o===null?e:[...e,n(o)]}function N8a(e,o){let r=s(e),a=R([...r.ended??[],...o]);return[...e,n(a.length>0?{...r,ended:a}:r)]}var $ss=(e)=>n(s(e)),s=(e)=>Hxi(e,Tmo(e,e))??{type:"session_cron_carry",tasks:[]};function F8a(e){return _1t.subscribe(()=>{try{e.append($ss(e.getSnapshot()))}catch(o){t(`[loop] cancel note not written: ${o instanceof Error?o.name:"unknown"}`,{level:"error"})}})}var n=(e)=>({attachment:e,type:"attachment",uuid:p(),timestamp:new Date().toISOString()});
export{Xgi,N8a,$ss,F8a};
