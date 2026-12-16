// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{dhe}from"./chunk-h3pw5vwr.js";import{pf}from"./chunk-9wjpn51s.js";import{nW}from"./chunk-9hvs1qn9.js";import{v}from"./chunk-942w3q9z.js";function Zla(){return r.terminal==="Apple_Terminal"}function qen(){return r.terminal==="Apple_Terminal"}function eQe(){return nW()}function h7l(e){return e==="iTerm.app"||e==="Apple_Terminal"}function g7l(){return r.terminal==="WezTerm"}function Yen(){return r.terminal==="tmux"}function X4s(){return t()}function J4s(){return n()}function _7l(){return n()}function n(){return t()&&(r.CLAUDE_BG_BACKEND==="daemon"||pf().versionReply===void 0)}function t(){let e=dhe();return!!r.STY||e==="screen"||e===null&&!!r.TERM?.startsWith("screen")}function y7l(){return v()==="windows"||!!r.WT_SESSION}
export{Zla,qen,eQe,h7l,g7l,Yen,X4s,J4s,_7l,y7l};
