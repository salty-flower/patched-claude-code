// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{MSi}from"./chunk-sqhvf3kv.js";import{Re}from"./chunk-3tyvygsn.js";var zre=new Re(()=>({}));function OQe(e,o){let r=e?.servers.get(o.name);return r!==void 0&&o.config.type==="http"&&o.config.url===r.url&&e?.heldSinceBoot(o.name)===!0?r.server:void 0}var x4e="claudecode/nobodyAsked",s=new WeakSet;function Ord(e){s.add(e)}function Ird(e){return s.has(e)}function J_a(e){return{source:"mcpServerPolicy",ruleBehavior:"ask",ruleValue:{toolName:e}}}function I7s(e,o){return{behavior:"ask",message:MSi(e.name),decisionReason:{type:"rule",rule:J_a(o)}}}
export{x4e,Ord,Ird,J_a,I7s,zre,OQe};
