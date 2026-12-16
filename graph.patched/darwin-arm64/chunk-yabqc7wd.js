// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{whe}from"./chunk-pgbkenz6.js";import{hf}from"./chunk-8ypbfg23.js";import{aj}from"./chunk-g6smeh22.js";import{E}from"./chunk-sqsdnyej.js";function Cca(){return r.terminal==="Apple_Terminal"}function Stn(){return r.terminal==="Apple_Terminal"}function cQe(){return aj()}function lJl(e){return e==="iTerm.app"||e==="Apple_Terminal"}function dJl(){return r.terminal==="WezTerm"}function wtn(){return r.terminal==="tmux"}function mqs(){return t()}function hqs(){return n()}function cJl(){return n()}function n(){return t()&&(r.CLAUDE_BG_BACKEND==="daemon"||hf().versionReply===void 0)}function t(){let e=whe();return!!r.STY||e==="screen"||e===null&&!!r.TERM?.startsWith("screen")}function uJl(){return E()==="windows"||!!r.WT_SESSION}
export{Cca,Stn,cQe,lJl,dJl,wtn,mqs,hqs,cJl,uJl};
