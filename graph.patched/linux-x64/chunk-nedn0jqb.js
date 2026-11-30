// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{tp}from"./chunk-kpsx6rkm.js";import{s}from"./chunk-xc5r471z.js";import{Xc}from"./chunk-pmkx33f4.js";function _9a(t){Xc().xtversionName=t}function R1t(){return Xc().xtversionName}function N1(){if(tp()?.isVscodeTerm)return!0;if(s.TERM_PROGRAM==="vscode")return!0;return Xc().xtversionName?.startsWith("xterm.js")??!1}function sis(){let t=Xc().xtversionName?.toLowerCase();return t!==void 0&&(t.startsWith("iterm2")||t.startsWith("tmux "))}function csn(){if(tp()?.isGhosttyXtv)return!0;return Xc().xtversionName?.toLowerCase().startsWith("ghostty")??!1}
export{_9a,R1t,N1,sis,csn};
