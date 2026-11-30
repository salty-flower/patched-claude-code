// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{kt}from"./chunk-hkd4rjdd.js";import{ke}from"./chunk-dt06c7wh.js";var r=new Set([ke,kt]);function Q9e(e){return r.has(e)}function L1a(e,n){return Q9e(e)?e:n}function wUt(e){return e===kt?"Select-Object -First, Select-Object -Last or Select-String":"head, tail or grep"}function FU(e){return e.isMcp!==!0&&Q9e(e.name)}
export{Q9e,L1a,wUt,FU};
