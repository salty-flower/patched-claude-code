// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{b,_n}from"./chunk-8wjf2a0h.js";import{t}from"./chunk-625sh1p3.js";import{A}from"./chunk-04a43aph.js";import{statfs as n}from"fs/promises";var f=[26985,4283649346,4266872130,12805120,198183888,1196443219,428016422,1397113167,1799439955,1952539503];async function GRr(r){return Number((await n(r)).type)>>>0}async function MRl(r){let o=A();if(o!=="linux"&&o!=="wsl")return!1;try{return f.includes(await GRr(r))}catch(e){if(_n(e)||b(e)==="ERR_INVALID_ARG_VALUE")return!1;return t(`Could not ask for the file system of ${r}: ${e}`),!0}}
export{GRr,MRl};
