// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Yje,s8,Do}from"./chunk-kn4g4q73.js";import{i}from"./chunk-8k72f2yb.js";import{oTa}from"./chunk-fapcxpyn.js";function O6(e,r){let n=o(r);try{if(r instanceof Error){let t=oTa(r);if(t.length>0)e.stack=[`${e.name}: ${e.message}`,...t].join(`
`)}}catch{}i(s8(e,{telemetryMessage:e.telemetryMessage,...n!==void 0&&{code:n}}))}function o(e){try{return Do(e)}catch{return}}function mN(e){let r=Yje(e);if(r!=="a value that is not a built-in error")return r;try{return e instanceof Error?"an error of another class":"a value that is not an Error"}catch{return"a value whose class cannot be read"}}function Uue(e){return`${mN(e)}, error code ${o(e)??"none"}`}
export{O6,mN,Uue};
