// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ee}from"./chunk-rtrpjy8e.js";import{We}from"./chunk-vp0h7dqq.js";function Ahi(o){if(!We(o))return;let n=o.protocols;if(!Array.isArray(n))return;let t=n.filter((r)=>typeof r==="string");return t.length>0?t:void 0}function N5a(o){let n=Ahi(o);if(n===void 0)return"";return` (subprotocols: ${n.map((t)=>`"${t}"`).join(", ")})`}var Grs=4,e=48;function Qfo(o){let n=o.slice(0,Grs).map((r)=>r.length>e?`${ee(r,e)}\u2026`:r),t=o.length-n.length;return`${n.map((r)=>`"${r}"`).join(", ")}${t>0?` (+${t} more)`:""}`}
export{Ahi,N5a,Grs,Qfo};
