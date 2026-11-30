// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";import{A}from"./chunk-04a43aph.js";import{Yse}from"./chunk-4e8t2rb8.js";import{Xc}from"./chunk-pmkx33f4.js";import{N1}from"./chunk-nedn0jqb.js";function a_i(){return s.terminal==="Apple_Terminal"}function T1t(){return s.terminal==="Apple_Terminal"}function Y8e(){return N1()}function u9a(e){return e==="iTerm.app"||e==="Apple_Terminal"}function f9a(){return s.terminal==="WezTerm"}function A1t(){return s.terminal==="tmux"}function Jss(){return n()}function Qss(){return r()}function p9a(){return r()}function r(){return n()&&(s.CLAUDE_BG_BACKEND==="daemon"||Xc().versionReply===void 0)}function n(){let e=Yse();return!!s.STY||e==="screen"||e===null&&!!s.TERM?.startsWith("screen")}function m9a(){return A()==="windows"||!!s.WT_SESSION}
export{a_i,T1t,Y8e,u9a,f9a,A1t,Jss,Qss,p9a,m9a};
