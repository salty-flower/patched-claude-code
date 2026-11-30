// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{b,_n}from"./chunk-kn4g4q73.js";import{t}from"./chunk-7f9wwz2z.js";import{C}from"./chunk-qg37gakr.js";import{statfs as n}from"fs/promises";var f=[26985,4283649346,4266872130,12805120,198183888,1196443219,428016422,1397113167,1799439955,1952539503];async function Lxo(r){return Number((await n(r)).type)>>>0}async function VOl(r){let o=C();if(o!=="linux"&&o!=="wsl")return!1;try{return f.includes(await Lxo(r))}catch(e){if(_n(e)||b(e)==="ERR_INVALID_ARG_VALUE")return!1;return t(`Could not ask for the file system of ${r}: ${e}`),!0}}
export{Lxo,VOl};
