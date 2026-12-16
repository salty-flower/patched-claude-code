// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pe,Fy}from"./chunk-fq96j556.js";import{Yce}from"./chunk-nbkazhda.js";function m3r(){return pe()&&!Yce(Fy())}var t="No file is sent unless this call is allowed.";function Wrd(o,e,s,n,r){let i=r?`${o}
${t}`:o;if(e)return{behavior:"ask",message:i,updatedInput:n,suppressAlwaysAllowRule:!0,defaultToNo:!0,decisionReason:{type:"safetyCheck",reason:i,classifierApprovable:!1}};return s.behavior==="allow"?s:{...s,message:i,updatedInput:n,decisionReason:s.decisionReason??{type:"other",reason:i}}}function jrd(o){let e=o?.checked?.note;return typeof e==="object"&&e!==null&&"connectorFiles"in e}
export{m3r,Wrd,jrd};
