// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{w}from"./chunk-0sar3p2s.js";import{s}from"./chunk-e49737k9.js";function t(){return process.argv.includes("--agent-teams")}function Bi(){if(!s.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS&&!t())return!1;if(!w("tengu_amber_flint",!0))return!1;return!0}async function E0i(){if(!Bi())return;let{captureTeammateModeSnapshot:e}=await import("./chunk-bevnbkdw.js");e()}
export{Bi,E0i};
