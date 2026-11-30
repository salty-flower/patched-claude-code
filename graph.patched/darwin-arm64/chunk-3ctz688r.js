// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";import{Qfe}from"./chunk-x08a3v8x.js";import{w}from"./chunk-0sar3p2s.js";function rWt(){if(Qfe())return!1;if(!s.CLAUDE_CODE_EXPERIMENTAL_OBSERVER_AGENTS)return!1;if(!w("tengu_observer_agents_enabled",!0))return!1;return!0}function DXa(){if(!rWt())return!1;if(!w("tengu_observer_subagent_fanout",!0))return!1;return!0}function LXa(){return w("tengu_keen_umbrella",!1)}
export{rWt,DXa,LXa};
