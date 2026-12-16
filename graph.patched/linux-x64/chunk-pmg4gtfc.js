// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Oe}from"./chunk-0x0p1dj0.js";import{O1}from"./chunk-vx3kbkms.js";import{GHe}from"./chunk-kgnzqza8.js";function DAc(t,o,s){let e=j7n(s);if(e.size===0)return;t.dropRewound(GHe,e),O1(o.removeByFilter((n)=>{let r=n.pollEvent?.replToolUseId;return r!==void 0&&e.has(r)},{reason:"rewound"}),"a rewind removed the REPL call this event comes from")}function j7n(t){let o=new Set;for(let s of t){if(s.type!=="assistant"||!Array.isArray(s.message.content))continue;for(let e of s.message.content)if(Oe(e)&&e.type==="tool_use"&&typeof e.id==="string")o.add(e.id)}return o}
export{DAc,j7n};
