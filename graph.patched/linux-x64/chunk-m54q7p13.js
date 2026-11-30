// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{TWe,N}from"./chunk-kpsx6rkm.js";import{a}from"./chunk-maknrb5e.js";import{Pt}from"./chunk-4r27abqh.js";import{Y_e,$6t,cL}from"./chunk-757mw3zq.js";import{i3}from"./chunk-pxzs8d6r.js";import{m4}from"./chunk-njb7d78b.js";import{Y3}from"./chunk-0mzt1vxy.js";import{Fe}from"./chunk-qr777a8f.js";var u=1000,c=new Fe(()=>new Set);function OGn(e,r,o,s){let n=r.trustedNetworkDirectories;if(Y_e(e,n))return"network";let t=Pt(e,s);if(o==="person")return e$(t,r)?"denied":void 0;if(Y3(e)||Y3(t))return"network";let i=i3(e,t,n);if(!i.ok)return"network";return[t,...i.pathsToCheck].some((d)=>e$(d,r))?"denied":void 0}function e$(e,r){try{return m(e,r)}catch(o){if(TWe(o))return!0;throw o}}function m(e,r){if(Y_e(e,r.trustedNetworkDirectories)){let o=c.of(N());if(!o.has(e)&&o.size<u)o.add(e),a("tengu_attachment_unc_read_blocked",{});return!0}if(cL(e,r,[e]))return!0;if(m4(e,r))return!0;return $6t(e,r,"read")!==null}
export{OGn,e$};
