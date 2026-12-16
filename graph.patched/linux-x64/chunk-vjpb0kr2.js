// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ja}from"./chunk-0k7v21qd.js";import{yFn}from"./chunk-m7hjd6ca.js";import{D,re,I,q}from"./chunk-bg0pb9w3.js";q();function Of(e,n,t){let i=Ja(),o=re(()=>i?.getDisplayText(e,n),[i,e,n]),r=o===void 0,s=i?"action_not_found":"no_context",u=I(!1);if(D(()=>{if(r&&!u.current)u.current=!0,yFn(e,n,t,s)},[r,e,n,t,s]),r)return t;return o===null?"":o}
export{Of};
