// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{GIe,N}from"./chunk-fq96j556.js";import{l}from"./chunk-8b9dd5cn.js";import{Ft}from"./chunk-v2ft0fz3.js";import{ZRe,lfn,QO}from"./chunk-h7wxhhz9.js";import{vG}from"./chunk-zxgpx0ex.js";import{FQ}from"./chunk-jw7my11x.js";import{bW}from"./chunk-z6w3tcyr.js";import{Re}from"./chunk-3tyvygsn.js";var u=1000,c=new Re(()=>new Set);function cNn(e,r,o,s){let n=r.trustedNetworkDirectories;if(ZRe(e,n))return"network";let t=Ft(e,s);if(o==="person")return cN(t,r)?"denied":void 0;if(bW(e)||bW(t))return"network";let i=FQ(e,t,n);if(!i.ok)return"network";return[t,...i.pathsToCheck].some((d)=>cN(d,r))?"denied":void 0}function cN(e,r){try{return m(e,r)}catch(o){if(GIe(o))return!0;throw o}}function m(e,r){if(ZRe(e,r.trustedNetworkDirectories)){let o=c.of(N());if(!o.has(e)&&o.size<u)o.add(e),l("tengu_attachment_unc_read_blocked",{});return!0}if(QO(e,r,[e]))return!0;if(vG(e,r))return!0;return lfn(e,r,"read")!==null}
export{cNn,cN};
