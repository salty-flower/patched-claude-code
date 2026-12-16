// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{T_i}from"./chunk-jds0am31.js";import{Re}from"./chunk-zc52keft.js";var Nre=new Re(()=>({}));function wQe(e,o){let r=e?.servers.get(o.name);return r!==void 0&&o.config.type==="http"&&o.config.url===r.url&&e?.heldSinceBoot(o.name)===!0?r.server:void 0}var S4e="claudecode/nobodyAsked",s=new WeakSet;function wtd(e){s.add(e)}function btd(e){return s.has(e)}function hha(e){return{source:"mcpServerPolicy",ruleBehavior:"ask",ruleValue:{toolName:e}}}function H3s(e,o){return{behavior:"ask",message:T_i(e.name),decisionReason:{type:"rule",rule:hha(o)}}}
export{S4e,wtd,btd,hha,H3s,Nre,wQe};
