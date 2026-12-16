// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{oe}from"./chunk-s91452mx.js";import{He}from"./chunk-rrfbwyvc.js";function Ssa(o){if(!He(o))return;let n=o.protocols;if(!Array.isArray(n))return;let t=n.filter((r)=>typeof r==="string");return t.length>0?t:void 0}function I5l(o){let n=Ssa(o);if(n===void 0)return"";return` (subprotocols: ${n.map((t)=>`"${t}"`).join(", ")})`}var gVs=4,e=48;function Gjo(o){let n=o.slice(0,gVs).map((r)=>r.length>e?`${oe(r,e)}\u2026`:r),t=o.length-n.length;return`${n.map((r)=>`"${r}"`).join(", ")}${t>0?` (+${t} more)`:""}`}
export{Ssa,I5l,gVs,Gjo};
