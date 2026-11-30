// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";import{swe}from"./chunk-93f0qkkf.js";var xpi="CLAUDE_CODE_RELAUNCH_BYPASS_SWITCH";async function y3a(e){if(e?.isBypassPermissionsModeAvailable===!1&&!e.isBypassHeldForAutoSwitch)return{};let i=e?.isBypassHeldForAutoSwitch?await swe(process.pid):void 0;return{[xpi]:i===void 0?"seen":`held:${process.pid}:${i}`}}async function S3a(){let e=s.CLAUDE_CODE_RELAUNCH_BYPASS_SWITCH;if(s.unset("CLAUDE_CODE_RELAUNCH_BYPASS_SWITCH"),!e)return;let i=/^held:(\d{1,10}):(.{1,64})$/.exec(e),n=Number(i?.[1]);if(i===null||n!==process.pid&&n!==process.ppid)return"seen";return await swe(n)===i[2]?"held":"seen"}
export{xpi,y3a,S3a};
