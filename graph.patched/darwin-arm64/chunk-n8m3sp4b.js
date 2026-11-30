// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{I_}from"./chunk-zap51za2.js";import{Xn}from"./chunk-hbrwk192.js";import{ZY,L5t}from"./chunk-g4nrdsaj.js";import{Nlt,rx,_c,Rw,mP}from"./chunk-yc52gktf.js";function d(e){return e!==void 0&&I_(e)?{kind:"unresolved",reason:"Its marketplace is a folder whose catalog could not be read, or lists it no more."}:{kind:"copy"}}async function NYs(e,o){let[r,l]=await Promise.all([mP(e,o),_c(o)]),n=l[Xn(e).marketplace??""]?.source;if(r===null)return d(n);let{source:t}=r.entry,c=Nlt(t,n);if(typeof t!=="string"||!c)return{kind:"copy"};let i=Rw(r.marketplaceInstallLocation)===void 0?"workspace":"system",a=await ZY(e,r.marketplaceInstallLocation,t,l,rx(),o,i);return a.kind==="ok"?{kind:"folder",path:a.entryPath}:{kind:"unresolved",reason:L5t(a,r.marketplaceInstallLocation,t).message}}export{NYs};
