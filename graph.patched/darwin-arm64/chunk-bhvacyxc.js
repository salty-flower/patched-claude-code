// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{On}from"./chunk-0dhtd7pr.js";import{to}from"./chunk-yp26xq50.js";import{we,Nt,j}from"./chunk-h79psxmv.js";j();function xF(c,o,t=1000,i=0,m){let e=to(),n=()=>On(Math.max(0,(m??Date.now())-c-i)),a=we((l)=>{if(!o)return()=>{};let r,u=()=>{try{l()}finally{r=e.setTimeout(u,t)}};return r=e.setTimeout(u,t),()=>r()},[o,t,e]);return Nt(a,n,n)}
export{xF};
