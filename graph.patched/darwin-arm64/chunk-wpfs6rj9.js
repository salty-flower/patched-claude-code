// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{BWi}from"./chunk-fq96j556.js";var bM={red:"red_FOR_SUBAGENTS_ONLY",blue:"blue_FOR_SUBAGENTS_ONLY",green:"green_FOR_SUBAGENTS_ONLY",yellow:"yellow_FOR_SUBAGENTS_ONLY",purple:"purple_FOR_SUBAGENTS_ONLY",orange:"orange_FOR_SUBAGENTS_ONLY",pink:"pink_FOR_SUBAGENTS_ONLY",cyan:"cyan_FOR_SUBAGENTS_ONLY"},uv=Object.keys(bM);function MV(e){return e!==void 0&&uv.includes(e)}function EPt(e){return e.userOverride??e.agentDefinitionColor}function CPt(e){if(e==="general-purpose")return;let o=BWi().get(e);if(o&&uv.includes(o))return bM[o];return}function qGn(e,n){let o=BWi();if(!n){o.delete(e);return}if(uv.includes(n))o.set(e,n)}
export{bM,uv,MV,EPt,CPt,qGn};
