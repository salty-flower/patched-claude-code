// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pe,Ly}from"./chunk-jrabtc4a.js";import{$ce}from"./chunk-n4b402zz.js";function BKr(){return pe()&&!$ce(Ly())}var t="No file is sent unless this call is allowed.";function Btd(o,e,s,n,r){let i=r?`${o}
${t}`:o;if(e)return{behavior:"ask",message:i,updatedInput:n,suppressAlwaysAllowRule:!0,defaultToNo:!0,decisionReason:{type:"safetyCheck",reason:i,classifierApprovable:!1}};return s.behavior==="allow"?s:{...s,message:i,updatedInput:n,decisionReason:s.decisionReason??{type:"other",reason:i}}}function jtd(o){let e=o?.checked?.note;return typeof e==="object"&&e!==null&&"connectorFiles"in e}
export{BKr,Btd,jtd};
