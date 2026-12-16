// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{zBi}from"./chunk-jrabtc4a.js";var kL={red:"red_FOR_SUBAGENTS_ONLY",blue:"blue_FOR_SUBAGENTS_ONLY",green:"green_FOR_SUBAGENTS_ONLY",yellow:"yellow_FOR_SUBAGENTS_ONLY",purple:"purple_FOR_SUBAGENTS_ONLY",orange:"orange_FOR_SUBAGENTS_ONLY",pink:"pink_FOR_SUBAGENTS_ONLY",cyan:"cyan_FOR_SUBAGENTS_ONLY"},dC=Object.keys(kL);function FV(e){return e!==void 0&&dC.includes(e)}function tDt(e){return e.userOverride??e.agentDefinitionColor}function nDt(e){if(e==="general-purpose")return;let o=zBi().get(e);if(o&&dC.includes(o))return kL[o];return}function sKn(e,n){let o=zBi();if(!n){o.delete(e);return}if(dC.includes(n))o.set(e,n)}
export{kL,dC,FV,tDt,nDt,sKn};
