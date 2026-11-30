// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{xn}from"./chunk-n8aejt4a.js";import{tr}from"./chunk-da2eq5at.js";import{we,Nt,W}from"./chunk-xmqx6azt.js";W();function TF(c,o,t=1000,i=0,m){let e=tr(),n=()=>xn(Math.max(0,(m??Date.now())-c-i)),a=we((l)=>{if(!o)return()=>{};let r,u=()=>{try{l()}finally{r=e.setTimeout(u,t)}};return r=e.setTimeout(u,t),()=>r()},[o,t,e]);return Nt(a,n,n)}
export{TF};
