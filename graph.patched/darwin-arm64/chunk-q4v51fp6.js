// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{qd}from"./chunk-m73necc1.js";import{Wpn}from"./chunk-s9nrmt4z.js";import{H,te,I,j}from"./chunk-h79psxmv.js";j();function mu(e,n,t){let i=qd(),o=te(()=>i?.getDisplayText(e,n),[i,e,n]),r=o===void 0,s=i?"action_not_found":"no_context",u=I(!1);if(H(()=>{if(r&&!u.current)u.current=!0,Wpn(e,n,t,s)},[r,e,n,t,s]),r)return t;return o===null?"":o}
export{mu};
