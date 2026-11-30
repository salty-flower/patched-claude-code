// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ze,Vi}from"./chunk-da2eq5at.js";import{c8,Loe,jl,Dei}from"./chunk-ww2svd60.js";import{lWo}from"./chunk-9zfmkh3k.js";import{xE,Pa}from"./chunk-fmwey2yp.js";import{OU}from"./chunk-tws03px4.js";import{I,W}from"./chunk-xmqx6azt.js";W();function a8(s=()=>!0,u=!0){OU(u);let i=xE(),e=I(Date.now()+lWo()),t=Vi(),a=Ze(),{refusedWithin:f,noteRefused:c}=Pa(),{refusedWithin:m,noteRefused:p}=Pa();function d(n=!1,l=!1,R=c8){let r=Date.now()<e.current;if(r)e.current=Date.now();let h=Math.max(i(),e.current),o=r&&(n||a)||Dei(t,c8)||jl(t,h,R);if(o||l||!s()||f()||m(Loe)){if(c(),o||n)p();return!0}return!1}return{refuseInput:d}}
export{a8};
