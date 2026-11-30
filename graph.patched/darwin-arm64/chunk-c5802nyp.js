// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-hjx160jg.js";import{n}from"./chunk-yp26xq50.js";import{el}from"./chunk-mcmfcg37.js";import{e,r}from"./chunk-rb9mzt8g.js";import{ok}from"./chunk-jb9fkdnx.js";function d(h){return h.startsWith(".")}function Ctn(g){let f=k(8),{place:o,files:t}=g;if(t.length===0){return null}let s;if(f[0]!==t)s=ok(t),f[0]=t,f[1]=s;else s=f[1];let c;if(f[2]!==o||f[3]!==s)c=r(n,{children:["Trusting ",o," loads ",s,"."]}),f[2]=o,f[3]=s,f[4]=c;else c=f[4];let i=c,a;if(f[5]!==t||f[6]!==i)a=t.every(d)?i:e(el,{multiline:!0,children:i}),f[5]=t,f[6]=i,f[7]=a;else a=f[7];return a}
export{Ctn};
