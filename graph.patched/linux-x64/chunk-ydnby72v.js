// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{XPe}from"./chunk-7ryvmwr7.js";var goa="CLAUDE_CODE_RELAUNCH_BYPASS_SWITCH";async function g6l(e){if(e?.isBypassPermissionsModeAvailable===!1&&!e.isBypassHeldForAutoSwitch)return{};let s=e?.isBypassHeldForAutoSwitch?await XPe(process.pid):void 0;return{[goa]:s===void 0?"seen":`held:${process.pid}:${s}`}}async function _6l(){let e=r.CLAUDE_CODE_RELAUNCH_BYPASS_SWITCH;if(r.unset("CLAUDE_CODE_RELAUNCH_BYPASS_SWITCH"),!e)return;let s=/^held:(\d{1,10}):(.{1,64})$/.exec(e),i=Number(s?.[1]);if(s===null||i!==process.pid&&i!==process.ppid)return"seen";return await XPe(i)===s[2]?"held":"seen"}
export{goa,g6l,_6l};
