// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{IIe,N}from"./chunk-jrabtc4a.js";import{l}from"./chunk-xct2rwx3.js";import{Ft}from"./chunk-3ev6a0cf.js";import{URe,Tun,qO}from"./chunk-d9z52m8x.js";import{bz}from"./chunk-y4ac432s.js";import{PQ}from"./chunk-w0krst8k.js";import{gj}from"./chunk-2sre138z.js";import{Re}from"./chunk-zc52keft.js";var u=1000,c=new Re(()=>new Set);function hHn(e,r,o,s){let n=r.trustedNetworkDirectories;if(URe(e,n))return"network";let t=Ft(e,s);if(o==="person")return iN(t,r)?"denied":void 0;if(gj(e)||gj(t))return"network";let i=PQ(e,t,n);if(!i.ok)return"network";return[t,...i.pathsToCheck].some((d)=>iN(d,r))?"denied":void 0}function iN(e,r){try{return m(e,r)}catch(o){if(IIe(o))return!0;throw o}}function m(e,r){if(URe(e,r.trustedNetworkDirectories)){let o=c.of(N());if(!o.has(e)&&o.size<u)o.add(e),l("tengu_attachment_unc_read_blocked",{});return!0}if(qO(e,r,[e]))return!0;if(bz(e,r))return!0;return Tun(e,r,"read")!==null}
export{hHn,iN};
