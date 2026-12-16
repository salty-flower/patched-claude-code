// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Mn}from"./chunk-w3qzh7b4.js";import{oo,Qle}from"./chunk-7p0wxkb1.js";import{be,I,kt,q}from"./chunk-bg0pb9w3.js";q();function Gj(u,e,t=1000,c=0,a){let o=oo(),r=I(0);r.current=Date.now();let n=()=>Mn(Math.max(0,(a??r.current)-u-c)),m=be((s)=>{if(r.current=Date.now(),!e)return()=>{};return Qle(o,()=>{r.current=Date.now(),s()},t)},[e,t,o]);return kt(m,n,n)}
export{Gj};
