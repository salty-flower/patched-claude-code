// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";import{C}from"./chunk-qg37gakr.js";import{lie}from"./chunk-med2v1nd.js";import{eu}from"./chunk-3yz1rdzc.js";import{WB}from"./chunk-7cscwsx1.js";function hyi(){return s.terminal==="Apple_Terminal"}function GBt(){return s.terminal==="Apple_Terminal"}function lYe(){return WB()}function O7a(e){return e==="iTerm.app"||e==="Apple_Terminal"}function P7a(){return s.terminal==="WezTerm"}function zBt(){return s.terminal==="tmux"}function Xis(){return n()}function Jis(){return r()}function I7a(){return r()}function r(){return n()&&(s.CLAUDE_BG_BACKEND==="daemon"||eu().versionReply===void 0)}function n(){let e=lie();return!!s.STY||e==="screen"||e===null&&!!s.TERM?.startsWith("screen")}function M7a(){return C()==="windows"||!!s.WT_SESSION}
export{hyi,GBt,lYe,O7a,P7a,zBt,Xis,Jis,I7a,M7a};
