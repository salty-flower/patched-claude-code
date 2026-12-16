// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Gye}from"./chunk-fq96j556.js";import{S,s_e}from"./chunk-zcwbv349.js";import{r}from"./chunk-3sgya0kt.js";import{Ic,C_e}from"./chunk-mqng47kt.js";import{wtt,Q1a}from"./chunk-qefzvyxr.js";var t=300000;function fos(){return r.CLAUDE_CODE_BRIEF||s_e("tengu_kairos_brief",!1,t)}function vDc(e){if(!e.includes(Ic)&&!e.includes(C_e))return!1;if(wtt())return!1;return fos()}function Xv(){return Gye()&&fos()||Q1a()}var n=`In brief mode, plain assistant text is hidden from the user \u2014 only ${Ic} reaches them. Call it now with your substantive reply for this turn. Do not mention this reminder; the message should read as if you wrote it unprompted, addressing only what the user actually asked. If you genuinely have nothing useful to tell the user, you may end the turn without calling it.`;function RDc(){let e=S("tengu_kairos_brief_stop_hook_text","");return typeof e==="string"&&e.length>0?e:n}
export{fos,vDc,Xv,RDc};
