// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{xn,w}from"./chunk-0sar3p2s.js";import{He}from"./chunk-h5r42mbr.js";import{s}from"./chunk-e49737k9.js";import{C}from"./chunk-qg37gakr.js";import{Wp}from"./chunk-xtd01xtk.js";import{ALo,eqe}from"./chunk-rfvabgn0.js";import{MW}from"./chunk-yss8yw6k.js";function Tl(e="send"){if(e==="send"&&Wp().messagingBeyondOwnAgentsDisabled)return!1;let r=s.CLAUDE_CODE_HARBOR_KITE;if(r!==void 0)return He(r);if(C()==="windows"&&!w("tengu_harbor_kite_win",!0))return!1;return w("tengu_harbor_kite",!0)}function cMe(e){if(eqe("tengu_cuddly_willow",!0))return!1;if(e?.flagsSettled===!1&&!(ALo("tengu_cuddly_willow")===!0&&MW())&&xn("tengu_cuddly_willow",!0).source==="fallback")return!1;return w("tengu_cuddly_willow",!0)}var D3t="Cross-session messaging is not available in this session.";function l1e(){return w("tengu_ethereal_curry",!0)}
export{Tl,cMe,D3t,l1e};
