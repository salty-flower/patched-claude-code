// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-xw6rnqhx.js";import{r}from"./chunk-3sgya0kt.js";import{XNt,Spe}from"./chunk-p6c67wxy.js";import{Ae}from"./chunk-n9rrw51h.js";import{l}from"./chunk-8b9dd5cn.js";import{Hr,OL}from"./chunk-whq6dad7.js";import{S}from"./chunk-zcwbv349.js";import{gne}from"./chunk-r9zbbyn5.js";import{UGo}from"./chunk-71y0phm4.js";import{ae}from"./chunk-5pjvj5et.js";function $Go(){return OL("feedbackDrafts")[0]??"notify"}function Rca(){if(gne()!==null)return!1;if(XNt())return!1;if(Spe())return!1;if(Ae()!=="firstParty")return!1;let e=r.CLAUDE_CODE_SEND_FEEDBACK;if(e===!1)return!1;return(e===!0&&!1||S("tengu_juniper_relay",!1))&&UGo()!=="gateway"}function YSe(){return $Go()!=="off"&&Rca()}function f2r(e,{storageV5:t,via:n}){let o=ae()&&t!==void 0?Hr("userSettings",{feedbackDrafts:e},void 0,t):Hr("userSettings",{feedbackDrafts:e});return l("tengu_feedback_drafts_setting_changed",{value:p(e),via:p(n)}),o}
export{$Go,Rca,YSe,f2r};
