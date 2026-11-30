// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";var e$n="CLAUDE_CODE_RELAUNCH_TERMINAL_SIZE";function dur(){let{columns:e,rows:r}=process.stdout;if(!e||!r)return{};return{[e$n]:`${e}x${r}`}}function hol(){let e=s.CLAUDE_CODE_RELAUNCH_TERMINAL_SIZE;if(s.unset(e$n),e===void 0||!process.stdout.isTTY)return;let r=/^([1-9]\d{0,3})x([1-9]\d{0,3})$/.exec(e);if(!r)return;process.stdout.columns||=Number(r[1]),process.stdout.rows||=Number(r[2])}
export{e$n,dur,hol};
