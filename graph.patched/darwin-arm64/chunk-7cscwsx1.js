// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{np}from"./chunk-bhankhfx.js";import{s}from"./chunk-e49737k9.js";import{eu}from"./chunk-3yz1rdzc.js";function L7a(t){eu().xtversionName=t}function KBt(){return eu().xtversionName}function WB(){if(np()?.isVscodeTerm)return!0;if(s.TERM_PROGRAM==="vscode")return!0;return eu().xtversionName?.startsWith("xterm.js")??!1}function ras(){let t=eu().xtversionName?.toLowerCase();return t!==void 0&&(t.startsWith("iterm2")||t.startsWith("tmux "))}function Tsn(){if(np()?.isGhosttyXtv)return!0;return eu().xtversionName?.toLowerCase().startsWith("ghostty")??!1}
export{L7a,KBt,WB,ras,Tsn};
