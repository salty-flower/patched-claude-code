// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Tre}from"./chunk-bhankhfx.js";import{w,Lae}from"./chunk-0sar3p2s.js";import{s}from"./chunk-e49737k9.js";import{dc,dle}from"./chunk-fn6g7hwk.js";import{D6e,eji}from"./chunk-vjbvhhmn.js";var t=300000;function Evr(){return s.CLAUDE_CODE_BRIEF||Lae("tengu_kairos_brief",!1,t)}function Gvd(e){if(!e.includes(dc)&&!e.includes(dle))return!1;if(D6e())return!1;return Evr()}function sC(){return Tre()&&Evr()||eji()}var r=`In brief mode, plain assistant text is hidden from the user \u2014 only ${dc} reaches them. Call it now with your substantive reply for this turn. Do not mention this reminder; the message should read as if you wrote it unprompted, addressing only what the user actually asked. If you genuinely have nothing useful to tell the user, you may end the turn without calling it.`;function zvd(){let e=w("tengu_kairos_brief_stop_hook_text","");return typeof e==="string"&&e.length>0?e:r}
export{Evr,Gvd,sC,zvd};
