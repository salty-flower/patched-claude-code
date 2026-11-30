// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Vd}from"./chunk-2qhhyfja.js";import{mpn}from"./chunk-6rxnkj86.js";import{D,te,I,W}from"./chunk-xmqx6azt.js";W();function fu(e,n,t){let i=Vd(),o=te(()=>i?.getDisplayText(e,n),[i,e,n]),r=o===void 0,s=i?"action_not_found":"no_context",u=I(!1);if(D(()=>{if(r&&!u.current)u.current=!0,mpn(e,n,t,s)},[r,e,n,t,s]),r)return t;return o===null?"":o}
export{fu};
