// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Pn}from"./chunk-dewrx3y1.js";import{oo,lde}from"./chunk-nqete1ph.js";import{be,I,kt,q}from"./chunk-1h3emvay.js";q();function YW(u,e,t=1000,c=0,a){let o=oo(),r=I(0);r.current=Date.now();let n=()=>Pn(Math.max(0,(a??r.current)-u-c)),m=be((s)=>{if(r.current=Date.now(),!e)return()=>{};return lde(o,()=>{r.current=Date.now(),s()},t)},[e,t,o]);return kt(m,n,n)}
export{YW};
