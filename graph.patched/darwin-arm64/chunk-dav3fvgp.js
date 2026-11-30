// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Nje,N}from"./chunk-bhankhfx.js";import{l}from"./chunk-twrxk7nz.js";import{Ot}from"./chunk-gptzjbax.js";import{dye,p3t,uD}from"./chunk-9aesj5mt.js";import{p5}from"./chunk-c3q1qxhe.js";import{bq}from"./chunk-rxankavc.js";import{o9}from"./chunk-h4vz6p7f.js";import{Fe}from"./chunk-515c3dzf.js";var u=1000,c=new Fe(()=>new Set);function _Gn(e,r,o,s){let n=r.trustedNetworkDirectories;if(dye(e,n))return"network";let t=Ot(e,s);if(o==="person")return r$(t,r)?"denied":void 0;if(o9(e)||o9(t))return"network";let i=p5(e,t,n);if(!i.ok)return"network";return[t,...i.pathsToCheck].some((d)=>r$(d,r))?"denied":void 0}function r$(e,r){try{return m(e,r)}catch(o){if(Nje(o))return!0;throw o}}function m(e,r){if(dye(e,r.trustedNetworkDirectories)){let o=c.of(N());if(!o.has(e)&&o.size<u)o.add(e),l("tengu_attachment_unc_read_blocked",{});return!0}if(uD(e,r,[e]))return!0;if(bq(e,r))return!0;return p3t(e,r,"read")!==null}
export{_Gn,r$};
