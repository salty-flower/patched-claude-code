// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Pe}from"./chunk-42ndaqnr.js";import{u$}from"./chunk-89607rrd.js";import{Yve}from"./chunk-e5kyqm8e.js";function pgd(t,o,s){let e=YPn(s);if(e.size===0)return;t.dropRewound(Yve,e),u$(o.removeByFilter((n)=>{let r=n.pollEvent?.replToolUseId;return r!==void 0&&e.has(r)},{reason:"rewound"}),"a rewind removed the REPL call this event comes from")}function YPn(t){let o=new Set;for(let s of t){if(s.type!=="assistant"||!Array.isArray(s.message.content))continue;for(let e of s.message.content)if(Pe(e)&&e.type==="tool_use"&&typeof e.id==="string")o.add(e.id)}return o}
export{pgd,YPn};
