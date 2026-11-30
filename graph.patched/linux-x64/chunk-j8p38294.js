// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{P_}from"./chunk-46gfqyds.js";import{Yn}from"./chunk-rkap53dk.js";import{W9,d3t}from"./chunk-xahaenq3.js";import{ylt,ZR,hc,Aw,fO}from"./chunk-bqhgd24a.js";function d(e){return e!==void 0&&P_(e)?{kind:"unresolved",reason:"Its marketplace is a folder whose catalog could not be read, or lists it no more."}:{kind:"copy"}}async function m8s(e,o){let[r,l]=await Promise.all([fO(e,o),hc(o)]),n=l[Yn(e).marketplace??""]?.source;if(r===null)return d(n);let{source:t}=r.entry,c=ylt(t,n);if(typeof t!=="string"||!c)return{kind:"copy"};let i=Aw(r.marketplaceInstallLocation)===void 0?"workspace":"system",a=await W9(e,r.marketplaceInstallLocation,t,l,ZR(),o,i);return a.kind==="ok"?{kind:"folder",path:a.entryPath}:{kind:"unresolved",reason:d3t(a,r.marketplaceInstallLocation,t).message}}export{m8s};
