// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{xe}from"./chunk-6wy1rb4n.js";import{PB}from"./chunk-jj8th01w.js";import{X0e}from"./chunk-6n0qb3ne.js";function RHc(t,o,s){let e=FXn(s);if(e.size===0)return;t.dropRewound(X0e,e),PB(o.removeByFilter((n)=>{let r=n.pollEvent?.replToolUseId;return r!==void 0&&e.has(r)},{reason:"rewound"}),"a rewind removed the REPL call this event comes from")}function FXn(t){let o=new Set;for(let s of t){if(s.type!=="assistant"||!Array.isArray(s.message.content))continue;for(let e of s.message.content)if(xe(e)&&e.type==="tool_use"&&typeof e.id==="string")o.add(e.id)}return o}
export{RHc,FXn};
