// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{oe}from"./chunk-9vf5ftvd.js";import{De}from"./chunk-qyjf3j8y.js";function iaa(o){if(!De(o))return;let n=o.protocols;if(!Array.isArray(n))return;let t=n.filter((r)=>typeof r==="string");return t.length>0?t:void 0}function J9l(o){let n=iaa(o);if(n===void 0)return"";return` (subprotocols: ${n.map((t)=>`"${t}"`).join(", ")})`}var W3s=4,e=48;function zjo(o){let n=o.slice(0,W3s).map((r)=>r.length>e?`${oe(r,e)}\u2026`:r),t=o.length-n.length;return`${n.map((r)=>`"${r}"`).join(", ")}${t>0?` (+${t} more)`:""}`}
export{iaa,J9l,W3s,zjo};
