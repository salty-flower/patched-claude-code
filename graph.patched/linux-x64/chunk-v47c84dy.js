// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{xe}from"./chunk-e54b0xqx.js";import{vn,S,cd}from"./chunk-v1kyay09.js";import{r}from"./chunk-yqe5b9pc.js";import{Bu}from"./chunk-43ec8j2b.js";import{Xir,cot}from"./chunk-shsnxarz.js";import{oH}from"./chunk-6n7gffse.js";import{v}from"./chunk-942w3q9z.js";function Yl(e="send"){if(e==="send"&&cd())return!1;if((e==="send"||e==="team")&&Bu().messagingBeyondOwnAgentsDisabled)return!1;let t=r.CLAUDE_CODE_HARBOR_KITE;if(t!==void 0)return xe(t);if(v()==="windows"&&!S("tengu_harbor_kite_win",!0))return!1;return S("tengu_harbor_kite",!0)}function LHe(e){if(cot("tengu_cuddly_willow",!0))return!1;if(e?.flagsSettled===!1&&!(Xir("tengu_cuddly_willow")===!0&&oH())&&vn("tengu_cuddly_willow",!0).source==="fallback")return!1;return S("tengu_cuddly_willow",!0)}var Qfn="Cross-session messaging is not available in this session.";function Uie(){return S("tengu_ethereal_curry",!0)}
export{Yl,LHe,Qfn,Uie};
