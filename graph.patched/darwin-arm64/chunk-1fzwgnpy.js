// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-fq96j556.js";import{cFe}from"./chunk-zcwbv349.js";import{zL}from"./chunk-hg98pbfq.js";import{Ho}from"./chunk-n8qepb3w.js";import{_Ne}from"./chunk-e6tajm8b.js";import{f6,zE,m6,Vur,wAe}from"./chunk-3nvd5yhw.js";function WJe(t){try{let e=cFe.of(N().host).value;if(e===void 0)return{answer:"not-now"};if(e===null)return{answer:"out"};let n=e.subscriptionType,r=n==="team"||n==="enterprise";if(!r&&t.consumerPlans!=="in")return{answer:"out"};if(!e.scopes?.includes(zL))return{answer:"out"};let o=!r&&n!=null,s=f6()!==null;if(!s&&!o)return{answer:"not-now"};let i=zE();if(i===void 0){if(!s||wAe()||!m6()||!Vur(e.accessToken))return{answer:"not-now"}}else if(!o||i!=="prosumer_oauth")return{answer:"out"};let a=_Ne();if(a==="taint")return{answer:"out"};if(a==="pending")return{answer:"not-now"};if(t.zeroRetentionOrganizations!=="in"&&Ho("zdr"))return{answer:"out"};return{answer:"clean",plan:n}}catch{return{answer:"out"}}}
export{WJe};
