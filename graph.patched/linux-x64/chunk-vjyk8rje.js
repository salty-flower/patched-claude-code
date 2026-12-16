// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-rmwzrnq2.js";import{r}from"./chunk-yqe5b9pc.js";import{vNt,cpe}from"./chunk-rj7j1d01.js";import{Ee}from"./chunk-n4mqz0z6.js";import{l}from"./chunk-xct2rwx3.js";import{Rr,xD}from"./chunk-qzxj00db.js";import{S}from"./chunk-v1kyay09.js";import{ane}from"./chunk-pa132mht.js";import{qGo}from"./chunk-42sykac2.js";import{ae}from"./chunk-3ambs1f6.js";function VGo(){return xD("feedbackDrafts")[0]??"notify"}function nda(){if(ane()!==null)return!1;if(vNt())return!1;if(cpe())return!1;if(Ee()!=="firstParty")return!1;let e=r.CLAUDE_CODE_SEND_FEEDBACK;if(e===!1)return!1;return(e===!0&&!1||S("tengu_juniper_relay",!1))&&qGo()!=="gateway"}function $Se(){return VGo()!=="off"&&nda()}function hWr(e,{storageV5:t,via:n}){let o=ae()&&t!==void 0?Rr("userSettings",{feedbackDrafts:e},void 0,t):Rr("userSettings",{feedbackDrafts:e});return l("tengu_feedback_drafts_setting_changed",{value:p(e),via:p(n)}),o}
export{VGo,nda,$Se,hWr};
