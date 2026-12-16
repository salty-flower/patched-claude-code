// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Sf,KT}from"./chunk-jrabtc4a.js";import{r}from"./chunk-yqe5b9pc.js";import{pf}from"./chunk-9wjpn51s.js";import{aat}from"./chunk-ym37c03n.js";function k7l(e){let t=pf();if(e===t.xtversionName)return;t.xtversionName=e,t.xtversionNameChanged.emit()}function Xen(){return pf().xtversionName}function nW(){if(Sf()?.isVscodeTerm)return!0;if(r.TERM_PROGRAM==="vscode")return!0;return pf().xtversionName?.startsWith("xterm.js")??!1}var KGo=aat(KT,(e)=>pf().xtversionNameChanged.subscribe(e));function Z4s(){let e=pf().xtversionName?.toLowerCase();return e!==void 0&&(e.startsWith("iterm2")||e.startsWith("tmux "))}function nPn(){if(Sf()?.isGhosttyXtv)return!0;return pf().xtversionName?.toLowerCase().startsWith("ghostty")??!1}
export{k7l,Xen,nW,KGo,Z4s,nPn};
