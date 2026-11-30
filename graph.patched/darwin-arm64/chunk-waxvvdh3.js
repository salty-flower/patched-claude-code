// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Oe}from"./chunk-namydd0b.js";import{h$}from"./chunk-xapzqsj2.js";import{dTe}from"./chunk-pfgn1008.js";function Eyd(t,o,s){let e=vPn(s);if(e.size===0)return;t.dropRewound(dTe,e),h$(o.removeByFilter((n)=>{let r=n.pollEvent?.replToolUseId;return r!==void 0&&e.has(r)},{reason:"rewound"}),"a rewind removed the REPL call this event comes from")}function vPn(t){let o=new Set;for(let s of t){if(s.type!=="assistant"||!Array.isArray(s.message.content))continue;for(let e of s.message.content)if(Oe(e)&&e.type==="tool_use"&&typeof e.id==="string")o.add(e.id)}return o}
export{Eyd,vPn};
