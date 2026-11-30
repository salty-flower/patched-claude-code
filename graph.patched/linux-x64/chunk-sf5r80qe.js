// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-tar8jgcy.js";import{n}from"./chunk-da2eq5at.js";import{el}from"./chunk-vxhsay2r.js";import{e,o}from"./chunk-3p2378yr.js";import{nk}from"./chunk-apa61rqv.js";function d(h){return h.startsWith(".")}function otn(g){let f=k(8),{place:l,files:t}=g;if(t.length===0){return null}let s;if(f[0]!==t)s=nk(t),f[0]=t,f[1]=s;else s=f[1];let c;if(f[2]!==l||f[3]!==s)c=o(n,{children:["Trusting ",l," loads ",s,"."]}),f[2]=l,f[3]=s,f[4]=c;else c=f[4];let i=c,a;if(f[5]!==t||f[6]!==i)a=t.every(d)?i:e(el,{multiline:!0,children:i}),f[5]=t,f[6]=i,f[7]=a;else a=f[7];return a}
export{otn};
