// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{jIe,Pee,dr}from"./chunk-dw4qt6hy.js";import{i}from"./chunk-j9mjsar2.js";import{Bfl}from"./chunk-276453m4.js";function a$(e,r){let n=o(r);try{if(r instanceof Error){let t=Bfl(r);if(t.length>0)e.stack=[`${e.name}: ${e.message}`,...t].join(`
`)}}catch{}i(Pee(e,{telemetryMessage:e.telemetryMessage,...n!==void 0&&{code:n}}))}function o(e){try{return dr(e)}catch{return}}function JI(e){let r=jIe(e);if(r!=="a value that is not a built-in error")return r;try{return e instanceof Error?"an error of another class":"a value that is not an Error"}catch{return"a value whose class cannot be read"}}function fWe(e){return`${JI(e)}, error code ${o(e)??"none"}`}
export{a$,JI,fWe};
