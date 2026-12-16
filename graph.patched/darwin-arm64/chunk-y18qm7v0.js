// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ie}from"./chunk-9wjmp5tb.js";import{An,S,cd}from"./chunk-zcwbv349.js";import{r}from"./chunk-3sgya0kt.js";import{ju}from"./chunk-hcz1enh8.js";import{Slr,vot}from"./chunk-meehp737.js";import{i0}from"./chunk-w1hq2q99.js";import{E}from"./chunk-sqsdnyej.js";function Yl(e="send"){if(e==="send"&&cd())return!1;if((e==="send"||e==="team")&&ju().messagingBeyondOwnAgentsDisabled)return!1;let t=r.CLAUDE_CODE_HARBOR_KITE;if(t!==void 0)return Ie(t);if(E()==="windows"&&!S("tengu_harbor_kite_win",!0))return!1;return S("tengu_harbor_kite",!0)}function Z0e(e){if(vot("tengu_cuddly_willow",!0))return!1;if(e?.flagsSettled===!1&&!(Slr("tengu_cuddly_willow")===!0&&i0())&&An("tengu_cuddly_willow",!0).source==="fallback")return!1;return S("tengu_cuddly_willow",!0)}var Gpn="Cross-session messaging is not available in this session.";function Jie(){return S("tengu_ethereal_curry",!0)}
export{Yl,Z0e,Gpn,Jie};
