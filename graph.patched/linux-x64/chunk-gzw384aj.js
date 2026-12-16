// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{m5}from"./chunk-9fdfdass.js";import{ju}from"./chunk-mwmz1mec.js";import{Rdt}from"./chunk-pf37pzjn.js";var o=48;function jUo(r){return m5(Rdt(r)).replace(/[\s\u2800]+/g," ").trim()}function GHr(r,t){let n=ju(jUo(t),o,{hard:!0,trim:!0}).split(`
`);return[r,...n.map((i)=>`\u2502 ${i}`)].join(`
`)}
export{jUo,GHr};
