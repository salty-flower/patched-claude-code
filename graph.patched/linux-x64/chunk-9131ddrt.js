// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{w}from"./chunk-6bm6jz2w.js";import{s}from"./chunk-xc5r471z.js";function t(){return process.argv.includes("--agent-teams")}function Bi(){if(!s.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS&&!t())return!1;if(!w("tengu_amber_flint",!0))return!1;return!0}async function ILi(){if(!Bi())return;let{captureTeammateModeSnapshot:e}=await import("./chunk-k95rg326.js");e()}
export{Bi,ILi};
