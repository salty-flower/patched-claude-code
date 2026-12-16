// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ve}from"./chunk-x9zs68cm.js";import{randomBytes as r}from"crypto";var t="toolu_resend_",o="toolu_harness_";function TCn(n){return typeof n==="string"&&(n.startsWith(o)||n.startsWith(t))}function wQi(){return`${o}${r(16).toString("hex")}`}function R2l(n){let e=r(8).toString("hex");return`${t}${e}${n===void 0?"":`_${i(e,n)}`}`}var s=/_([\da-f]{16})_([\da-f]{20})$/;function x2l(n){let e=s.exec(String(n))?.[0];return e===void 0?wQi():`${t}${r(16).toString("hex")}${e}`}var bQi="not sent: the chat already has this file as it is";function P2l(n){let[,e,f]=(typeof n==="string"&&n.startsWith(t)?s.exec(n):void 0)??[];return e===void 0?void 0:(u)=>i(e,Ve(u))===f?bQi:void 0}function i(n,e){return Ve(`${n}${e}`).slice(0,20)}var d="anthropic/fencesHarnessSends";function O2l(){return{experimental:{[d]:{v:1}}}}
export{TCn,wQi,R2l,x2l,bQi,P2l,O2l};
