// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Qa}from"./chunk-dxqzvwzd.js";import{tFn}from"./chunk-yr0ce8s4.js";import{L,re,I,q}from"./chunk-1h3emvay.js";q();function If(e,n,t){let i=Qa(),o=re(()=>i?.getDisplayText(e,n),[i,e,n]),r=o===void 0,s=i?"action_not_found":"no_context",u=I(!1);if(L(()=>{if(r&&!u.current)u.current=!0,tFn(e,n,t,s)},[r,e,n,t,s]),r)return t;return o===null?"":o}
export{If};
