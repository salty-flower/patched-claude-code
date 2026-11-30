// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{w9}from"./chunk-2zpkqm46.js";import{Uc}from"./chunk-0dhtd7pr.js";import{T8e}from"./chunk-szdzgey9.js";var o=48;function yco(r){return w9(T8e(r)).replace(/[\s\u2800]+/g," ").trim()}function BZo(r,t){let n=Uc(yco(t),o,{hard:!0,trim:!0}).split(`
`);return[r,...n.map((i)=>`\u2502 ${i}`)].join(`
`)}
export{yco,BZo};
