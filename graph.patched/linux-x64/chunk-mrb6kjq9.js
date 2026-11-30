// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{NWe,XY,Dr}from"./chunk-8wjf2a0h.js";import{i}from"./chunk-tf0snzjn.js";import{uEa}from"./chunk-q49b1dcn.js";function kK(e,r){let n=o(r);try{if(r instanceof Error){let t=uEa(r);if(t.length>0)e.stack=[`${e.name}: ${e.message}`,...t].join(`
`)}}catch{}i(XY(e,{telemetryMessage:e.telemetryMessage,...n!==void 0&&{code:n}}))}function o(e){try{return Dr(e)}catch{return}}function fN(e){let r=NWe(e);if(r!=="a value that is not a built-in error")return r;try{return e instanceof Error?"an error of another class":"a value that is not an Error"}catch{return"a value whose class cannot be read"}}function Tue(e){return`${fN(e)}, error code ${o(e)??"none"}`}
export{kK,fN,Tue};
