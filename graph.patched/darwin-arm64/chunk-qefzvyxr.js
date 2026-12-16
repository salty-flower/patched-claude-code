// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pe}from"./chunk-fq96j556.js";import{gt,yt,S,Rw}from"./chunk-zcwbv349.js";import{r}from"./chunk-3sgya0kt.js";function l(t){let e=t?.pewter_owl_model;if(typeof e==="string"&&e!=="")return e;return S("tengu_pewter_owl_model","")}function n(t){if(r.CLAUDE_CODE_PEWTER_OWL!==void 0)return r.CLAUDE_CODE_PEWTER_OWL;if(pe())return!1;let e=Rw(void 0,"pewter_owl_model",t),o=l(e);if(o!==""&&!yt(gt()).includes(o))return!1;return S(`tengu_${t}`,!1)||e?.[t]===!0}function wtt(){if(r.CLAUDE_CODE_PEWTER_OWL_TOOL!==void 0)return r.CLAUDE_CODE_PEWTER_OWL_TOOL;return n("pewter_owl_tool")}function Q1a(){return n("pewter_owl_brief")}
export{wtt,Q1a};
