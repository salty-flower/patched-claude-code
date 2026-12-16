// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-jrabtc4a.js";import{JNe}from"./chunk-v1kyay09.js";import{jD}from"./chunk-4t2nq8nb.js";import{Ro}from"./chunk-crkfqaak.js";import{oNe}from"./chunk-2dje7dvs.js";import{i2,zv,l2,ycr,dEe}from"./chunk-ydtc05rq.js";function PJe(t){try{let e=JNe.of(N().host).value;if(e===void 0)return{answer:"not-now"};if(e===null)return{answer:"out"};let n=e.subscriptionType,r=n==="team"||n==="enterprise";if(!r&&t.consumerPlans!=="in")return{answer:"out"};if(!e.scopes?.includes(jD))return{answer:"out"};let o=!r&&n!=null,s=i2()!==null;if(!s&&!o)return{answer:"not-now"};let i=zv();if(i===void 0){if(!s||dEe()||!l2()||!ycr(e.accessToken))return{answer:"not-now"}}else if(!o||i!=="prosumer_oauth")return{answer:"out"};let a=oNe();if(a==="taint")return{answer:"out"};if(a==="pending")return{answer:"not-now"};if(t.zeroRetentionOrganizations!=="in"&&Ro("zdr"))return{answer:"out"};return{answer:"clean",plan:n}}catch{return{answer:"out"}}}
export{PJe};
