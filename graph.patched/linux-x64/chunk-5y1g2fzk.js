// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{S}from"./chunk-v1kyay09.js";import{r}from"./chunk-yqe5b9pc.js";function t(){return process.argv.includes("--agent-teams")}function zi(){if(!r.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS&&!t())return!1;if(!S("tengu_amber_flint",!0))return!1;return!0}async function SRa(){if(!zi())return;let{captureTeammateModeSnapshot:e}=await import("./chunk-x5vcpaqm.js");e()}
export{zi,SRa};
