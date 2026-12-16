// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{S}from"./chunk-zcwbv349.js";import{r}from"./chunk-3sgya0kt.js";function t(){return process.argv.includes("--agent-teams")}function Vi(){if(!r.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS&&!t())return!1;if(!S("tengu_amber_flint",!0))return!1;return!0}async function tOa(){if(!Vi())return;let{captureTeammateModeSnapshot:e}=await import("./chunk-23m4qdzn.js");e()}
export{Vi,tOa};
