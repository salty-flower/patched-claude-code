// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ke}from"./chunk-3epz0zrs.js";import{randomBytes as r}from"crypto";var t="toolu_resend_",o="toolu_harness_";function tRn(n){return typeof n==="string"&&(n.startsWith(o)||n.startsWith(t))}function iea(){return`${o}${r(16).toString("hex")}`}function YVl(n){let e=r(8).toString("hex");return`${t}${e}${n===void 0?"":`_${i(e,n)}`}`}var s=/_([\da-f]{16})_([\da-f]{20})$/;function XVl(n){let e=s.exec(String(n))?.[0];return e===void 0?iea():`${t}${r(16).toString("hex")}${e}`}var aea="not sent: the chat already has this file as it is";function JVl(n){let[,e,f]=(typeof n==="string"&&n.startsWith(t)?s.exec(n):void 0)??[];return e===void 0?void 0:(u)=>i(e,Ke(u))===f?aea:void 0}function i(n,e){return Ke(`${n}${e}`).slice(0,20)}var d="anthropic/fencesHarnessSends";function QVl(){return{experimental:{[d]:{v:1}}}}
export{tRn,iea,YVl,XVl,aea,JVl,QVl};
