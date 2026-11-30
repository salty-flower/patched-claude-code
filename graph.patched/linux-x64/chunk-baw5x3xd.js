// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ge,q_}from"./chunk-kpsx6rkm.js";import{Oie}from"./chunk-2y83twhx.js";function pdo(){return ge()&&!Oie(q_())}var t="No file is sent unless this call is allowed.";function ZZa(o,e,s,n,r){let i=r?`${o}
${t}`:o;if(e)return{behavior:"ask",message:i,updatedInput:n,suppressAlwaysAllowRule:!0,defaultToNo:!0,decisionReason:{type:"safetyCheck",reason:i,classifierApprovable:!1}};return s.behavior==="allow"?s:{...s,message:i,updatedInput:n,decisionReason:s.decisionReason??{type:"other",reason:i}}}function eel(o){let e=o?.checked?.note;return typeof e==="object"&&e!==null&&"connectorFiles"in e}
export{pdo,ZZa,eel};
