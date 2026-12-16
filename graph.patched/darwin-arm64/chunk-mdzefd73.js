// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r_,qn}from"./chunk-0tke9r7c.js";import{UTt,zI,bu,Zw,sM}from"./chunk-872997pb.js";import{Vne,chn}from"./chunk-nxqcq9m7.js";function d(e){return e!==void 0&&r_(e)?{kind:"unresolved",reason:"Its marketplace is a folder whose catalog could not be read, or lists it no more."}:{kind:"copy"}}async function N2i(e,o){let[r,l]=await Promise.all([sM(e,o),bu(o)]),s=l[qn(e).marketplace??""]?.source;if(r===null)return d(s);let{source:t}=r.entry,i=UTt(t,s);if(typeof t!=="string"||!i)return{kind:"copy"};let c=Zw(r.marketplaceInstallLocation)===void 0?"workspace":"system",a=await Vne(e,r.marketplaceInstallLocation,t,l,zI(),o,c);return a.kind==="ok"?{kind:"folder",path:a.entryPath}:{kind:"unresolved",reason:chn(a,r.marketplaceInstallLocation,t).message}}export{N2i};
