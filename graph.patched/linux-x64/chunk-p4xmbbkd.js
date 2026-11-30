// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ler}from"./chunk-3h03n3jx.js";import{OA}from"./chunk-wkjwe08f.js";function z4(o,n){let e=OA(o,"fable_5_mitigations",n);if(e!==void 0)return e;if(o==="claude-mythos-5")return!0;return!1}function mmt(o){return!Ler()&&OA(o,"fable_5_1_prompt_bundle")===!0}function qOt(o){return o.startsWith("claude-fable-")}function cGl(o){return o.startsWith("claude-mythos-")}function N0o(o){return!1}
export{z4,mmt,qOt,cGl,N0o};
