// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{S}from"./chunk-v1kyay09.js";import{wbe}from"./chunk-fptgssmx.js";function jen(){if(wbe())return!1;if(!r.CLAUDE_CODE_EXPERIMENTAL_OBSERVER_AGENTS)return!1;if(!S("tengu_observer_agents_enabled",!0))return!1;return!0}function o7l(){if(!jen())return!1;if(!S("tengu_observer_subagent_fanout",!0))return!1;return!0}function r7l(){return S("tengu_keen_umbrella",!1)}
export{jen,o7l,r7l};
