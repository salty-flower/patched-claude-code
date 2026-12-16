// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{wt}from"./chunk-veaqfq9b.js";import{ke}from"./chunk-rv2k942z.js";var G5i=new Set([ke,wt]);function Zlt(e){return G5i.has(e)}function dFl(e,n){return Zlt(e)?e:n}function rQt(e){return e===wt?"Select-Object -First, Select-Object -Last or Select-String":"head, tail or grep"}function HF(e){return e.isMcp!==!0&&Zlt(e.name)}
export{G5i,Zlt,dFl,rQt,HF};
