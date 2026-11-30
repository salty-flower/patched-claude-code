// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{uY}from"./chunk-xv20h9sv.js";import{Hc}from"./chunk-n8aejt4a.js";import{c8e}from"./chunk-73zd222s.js";var o=48;function Idr(r){return uY(c8e(r)).replace(/[\s\u2800]+/g," ").trim()}function GQr(r,t){let n=Hc(Idr(t),o,{hard:!0,trim:!0}).split(`
`);return[r,...n.map((i)=>`\u2502 ${i}`)].join(`
`)}
export{Idr,GQr};
