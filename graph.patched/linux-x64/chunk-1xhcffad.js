// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{b}from"./chunk-rrfbwyvc.js";function f(o,r){if(b(r)){let t=Object.create(null);for(let e of Object.keys(r).sort())if(e<":")Object.defineProperty(t,e,{value:r[e],enumerable:!0});else t[e]=r[e];return t}return r}var nRs="\x00unserializable:";function n(){let o=0;return()=>`${nRs}${++o}`}var s=n();function gi(o){try{return JSON.stringify(o,f)}catch{return s()}}export{nRs,gi};
