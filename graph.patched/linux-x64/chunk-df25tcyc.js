// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ja}from"./chunk-0k7v21qd.js";import{DO,han,yFn}from"./chunk-m7hjd6ca.js";import{D,I,q}from"./chunk-bg0pb9w3.js";q();function sl(e,i,t){let o=Ja(),n=o?han(e,i,o.bindings):void 0,r=n===void 0,f=o?"action_not_found":"no_context",d=I(!1);if(D(()=>{if(r&&!d.current)d.current=!0,yFn(e,i,t,f)},[r,e,i,t,f]),n===void 0)return t;return n===null?"":DO(n)}
export{sl};
