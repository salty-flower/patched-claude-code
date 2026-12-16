// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{S}from"./chunk-zcwbv349.js";import{Pbe}from"./chunk-86gxrj1g.js";function Ptn(){if(Pbe())return!1;if(!r.CLAUDE_CODE_EXPERIMENTAL_OBSERVER_AGENTS)return!1;if(!S("tengu_observer_agents_enabled",!0))return!1;return!0}function yQl(){if(!Ptn())return!1;if(!S("tengu_observer_subagent_fanout",!0))return!1;return!0}function SQl(){return S("tengu_keen_umbrella",!1)}
export{Ptn,yQl,SQl};
