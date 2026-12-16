// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{bf,KC}from"./chunk-fq96j556.js";import{r}from"./chunk-3sgya0kt.js";import{hf}from"./chunk-8ypbfg23.js";import{Iat}from"./chunk-yc07krj7.js";function hJl(e){let t=hf();if(e===t.xtversionName)return;t.xtversionName=e,t.xtversionNameChanged.emit()}function btn(){return hf().xtversionName}function aj(){if(bf()?.isVscodeTerm)return!0;if(r.TERM_PROGRAM==="vscode")return!0;return hf().xtversionName?.startsWith("xterm.js")??!1}var FGo=Iat(KC,(e)=>hf().xtversionNameChanged.subscribe(e));function _qs(){let e=hf().xtversionName?.toLowerCase();return e!==void 0&&(e.startsWith("iterm2")||e.startsWith("tmux "))}function Txn(){if(bf()?.isGhosttyXtv)return!0;return hf().xtversionName?.toLowerCase().startsWith("ghostty")??!1}
export{hJl,btn,aj,FGo,_qs,Txn};
