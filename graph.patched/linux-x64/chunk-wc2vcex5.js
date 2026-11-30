// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{IMs}from"./chunk-xkdgq2q4.js";import{Fe}from"./chunk-qr777a8f.js";var P5=new Fe(()=>({}));function kze(e,o){let r=e?.servers.get(o.name);return r!==void 0&&o.config.type==="http"&&o.config.url===r.url&&e?.heldSinceBoot(o.name)===!0?r.server:void 0}var dke="claudecode/nobodyAsked",s=new WeakSet;function IZa(e){s.add(e)}function MZa(e){return s.has(e)}function Jki(e){return{source:"mcpServerPolicy",ruleBehavior:"ask",ruleValue:{toolName:e}}}function fds(e,o){return{behavior:"ask",message:IMs(e.name),decisionReason:{type:"rule",rule:Jki(o)}}}
export{dke,IZa,MZa,Jki,fds,P5,kze};
