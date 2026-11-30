// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{On,w}from"./chunk-6bm6jz2w.js";import{De}from"./chunk-qapb48jn.js";import{s}from"./chunk-xc5r471z.js";import{A}from"./chunk-04a43aph.js";import{$p}from"./chunk-6dgjdwrt.js";import{LLr,jqe}from"./chunk-ghkrczrh.js";import{Aj}from"./chunk-j08jz51t.js";function Tl(e="send"){if(e==="send"&&$p().messagingBeyondOwnAgentsDisabled)return!1;let r=s.CLAUDE_CODE_HARBOR_KITE;if(r!==void 0)return De(r);if(A()==="windows"&&!w("tengu_harbor_kite_win",!0))return!1;return w("tengu_harbor_kite",!0)}function ZIe(e){if(jqe("tengu_cuddly_willow",!0))return!1;if(e?.flagsSettled===!1&&!(LLr("tengu_cuddly_willow")===!0&&Aj())&&On("tengu_cuddly_willow",!0).source==="fallback")return!1;return w("tengu_cuddly_willow",!0)}var a5t="Cross-session messaging is not available in this session.";function XUe(){return w("tengu_ethereal_curry",!0)}
export{Tl,ZIe,a5t,XUe};
