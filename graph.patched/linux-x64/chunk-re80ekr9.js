// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";import{KSe}from"./chunk-3gcbfy7q.js";var sfi="CLAUDE_CODE_RELAUNCH_BYPASS_SWITCH";async function C4a(e){if(e?.isBypassPermissionsModeAvailable===!1&&!e.isBypassHeldForAutoSwitch)return{};let i=e?.isBypassHeldForAutoSwitch?await KSe(process.pid):void 0;return{[sfi]:i===void 0?"seen":`held:${process.pid}:${i}`}}async function R4a(){let e=s.CLAUDE_CODE_RELAUNCH_BYPASS_SWITCH;if(s.unset("CLAUDE_CODE_RELAUNCH_BYPASS_SWITCH"),!e)return;let i=/^held:(\d{1,10}):(.{1,64})$/.exec(e),n=Number(i?.[1]);if(i===null||n!==process.pid&&n!==process.ppid)return"seen";return await KSe(n)===i[2]?"held":"seen"}
export{sfi,C4a,R4a};
