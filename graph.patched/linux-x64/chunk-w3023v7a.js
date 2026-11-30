// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ge}from"./chunk-kpsx6rkm.js";import{ct,St,w,sS}from"./chunk-6bm6jz2w.js";import{s}from"./chunk-xc5r471z.js";function n(t){let e=t?.pewter_owl_model;if(typeof e==="string"&&e!=="")return e;return w("tengu_pewter_owl_model","")}function o(t){if(s.CLAUDE_CODE_PEWTER_OWL!==void 0)return s.CLAUDE_CODE_PEWTER_OWL;if(ge())return!1;let e=sS(),r=n(e);if(r!==""&&!St(ct()).includes(r))return!1;return w(`tengu_${t}`,!1)||e?.[t]===!0}function vKe(){if(s.CLAUDE_CODE_PEWTER_OWL_TOOL!==void 0)return s.CLAUDE_CODE_PEWTER_OWL_TOOL;return o("pewter_owl_tool")}function p1i(){return o("pewter_owl_brief")}
export{vKe,p1i};
