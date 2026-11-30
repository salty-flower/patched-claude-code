// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";var uFn="CLAUDE_CODE_RELAUNCH_TERMINAL_SIZE";function nco(){let{columns:e,rows:r}=process.stdout;if(!e||!r)return{};return{[uFn]:`${e}x${r}`}}function rtl(){let e=s.CLAUDE_CODE_RELAUNCH_TERMINAL_SIZE;if(s.unset(uFn),e===void 0||!process.stdout.isTTY)return;let r=/^([1-9]\d{0,3})x([1-9]\d{0,3})$/.exec(e);if(!r)return;process.stdout.columns||=Number(r[1]),process.stdout.rows||=Number(r[2])}
export{uFn,nco,rtl};
