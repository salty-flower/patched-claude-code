// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{tDs}from"./chunk-kr9f3jnw.js";import{Fe}from"./chunk-515c3dzf.js";var N3=new Fe(()=>({}));function MGe(e,o){let r=e?.servers.get(o.name);return r!==void 0&&o.config.type==="http"&&o.config.url===r.url&&e?.heldSinceBoot(o.name)===!0?r.server:void 0}var Eke="claudecode/nobodyAsked",s=new WeakSet;function Gtl(e){s.add(e)}function ztl(e){return s.has(e)}function zvi(e){return{source:"mcpServerPolicy",ruleBehavior:"ask",ruleValue:{toolName:e}}}function Mcs(e,o){return{behavior:"ask",message:tDs(e.name),decisionReason:{type:"rule",rule:zvi(o)}}}
export{Eke,Gtl,ztl,zvi,Mcs,N3,MGe};
