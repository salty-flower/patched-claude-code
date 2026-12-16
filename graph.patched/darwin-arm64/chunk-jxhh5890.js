// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Aq}from"./chunk-n1nfzdb5.js";import{Gu}from"./chunk-9kekh9m1.js";import{Gdt}from"./chunk-atyqpv27.js";var o=48;function VUo(r){return Aq(Gdt(r)).replace(/[\s\u2800]+/g," ").trim()}function dFr(r,t){let n=Gu(VUo(t),o,{hard:!0,trim:!0}).split(`
`);return[r,...n.map((i)=>`\u2502 ${i}`)].join(`
`)}
export{VUo,dFr};
