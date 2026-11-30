// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{n}from"./chunk-yp26xq50.js";import{k}from"./chunk-hjx160jg.js";import{fd}from"./chunk-a0fdxkfq.js";import{e}from"./chunk-rb9mzt8g.js";function SPn(s){let b=k(3),{children:u,exitActive:o,onInterrupt:x,italic:r}=s,R=o===void 0?!0:o,t=r===void 0?!1:r,{pending:y,keyName:N}=fd(void 0,x,R);const i=y?`Press ${N} again to exit`:u;let a;if(b[0]!==t||b[1]!==i)a=e(n,{dimColor:!0,italic:t,children:i}),b[0]=t,b[1]=i,b[2]=a;else a=b[2];return a}
export{SPn};
