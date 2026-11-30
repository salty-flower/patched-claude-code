// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ee}from"./chunk-ep78artf.js";import{je}from"./chunk-jy8bh45d.js";function omi(o){if(!je(o))return;let n=o.protocols;if(!Array.isArray(n))return;let t=n.filter((r)=>typeof r==="string");return t.length>0?t:void 0}function V6a(o){let n=omi(o);if(n===void 0)return"";return` (subprotocols: ${n.map((t)=>`"${t}"`).join(", ")})`}var Hrs=4,e=48;function hfr(o){let n=o.slice(0,Hrs).map((r)=>r.length>e?`${ee(r,e)}\u2026`:r),t=o.length-n.length;return`${n.map((r)=>`"${r}"`).join(", ")}${t>0?` (+${t} more)`:""}`}
export{omi,V6a,Hrs,hfr};
