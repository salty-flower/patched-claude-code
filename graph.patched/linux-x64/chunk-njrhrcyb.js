// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{moe}from"./chunk-kpsx6rkm.js";import{w,vae}from"./chunk-6bm6jz2w.js";import{s}from"./chunk-xc5r471z.js";import{lc,Jae}from"./chunk-hsmpnmvm.js";import{vKe,p1i}from"./chunk-w3023v7a.js";var t=300000;function gEo(){return s.CLAUDE_CODE_BRIEF||vae("tengu_kairos_brief",!1,t)}function Fkd(e){if(!e.includes(lc)&&!e.includes(Jae))return!1;if(vKe())return!1;return gEo()}function sA(){return moe()&&gEo()||p1i()}var r=`In brief mode, plain assistant text is hidden from the user \u2014 only ${lc} reaches them. Call it now with your substantive reply for this turn. Do not mention this reminder; the message should read as if you wrote it unprompted, addressing only what the user actually asked. If you genuinely have nothing useful to tell the user, you may end the turn without calling it.`;function $kd(){let e=w("tengu_kairos_brief_stop_hook_text","");return typeof e==="string"&&e.length>0?e:r}
export{gEo,Fkd,sA,$kd};
