// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{A}from"./chunk-3rv0y69m.js";import{o}from"./chunk-nqete1ph.js";import{Ol}from"./chunk-z9mjwsz9.js";import{e,s}from"./chunk-md9kes28.js";import{uC}from"./chunk-cjx3911m.js";function d(h){return h.startsWith(".")}function eTn(g){let f=A(8),{place:n,files:t}=g;if(t.length===0){return null}let i;if(f[0]!==t)i=uC(t),f[0]=t,f[1]=i;else i=f[1];let c;if(f[2]!==n||f[3]!==i)c=s(o,{children:["Trusting ",n," loads ",i,"."]}),f[2]=n,f[3]=i,f[4]=c;else c=f[4];let r=c,a;if(f[5]!==t||f[6]!==r)a=t.every(d)?r:e(Ol,{multiline:!0,children:r}),f[5]=t,f[6]=r,f[7]=a;else a=f[7];return a}
export{eTn};
