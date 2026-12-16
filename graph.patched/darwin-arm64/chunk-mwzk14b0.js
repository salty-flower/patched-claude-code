// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ePe,$ee,dr}from"./chunk-gxs6n6hw.js";import{i}from"./chunk-9yd6jbks.js";import{ehl}from"./chunk-raph4zjg.js";function u1(e,r){let n=o(r);try{if(r instanceof Error){let t=ehl(r);if(t.length>0)e.stack=[`${e.name}: ${e.message}`,...t].join(`
`)}}catch{}i($ee(e,{telemetryMessage:e.telemetryMessage,...n!==void 0&&{code:n}}))}function o(e){try{return dr(e)}catch{return}}function eP(e){let r=ePe(e);if(r!=="a value that is not a built-in error")return r;try{return e instanceof Error?"an error of another class":"a value that is not an Error"}catch{return"a value whose class cannot be read"}}function Hje(e){return`${eP(e)}, error code ${o(e)??"none"}`}
export{u1,eP,Hje};
