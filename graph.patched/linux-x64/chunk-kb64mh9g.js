// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{E}from"./chunk-xm3ptvhe.js";import{o}from"./chunk-7p0wxkb1.js";import{Pl}from"./chunk-n44wcy6a.js";import{e,s}from"./chunk-md9kes28.js";import{cT}from"./chunk-k03tsv0n.js";function d(h){return h.startsWith(".")}function fTn(g){let f=E(8),{place:n,files:t}=g;if(t.length===0){return null}let i;if(f[0]!==t)i=cT(t),f[0]=t,f[1]=i;else i=f[1];let c;if(f[2]!==n||f[3]!==i)c=s(o,{children:["Trusting ",n," loads ",i,"."]}),f[2]=n,f[3]=i,f[4]=c;else c=f[4];let r=c,a;if(f[5]!==t||f[6]!==r)a=t.every(d)?r:e(Pl,{multiline:!0,children:r}),f[5]=t,f[6]=r,f[7]=a;else a=f[7];return a}
export{fTn};
