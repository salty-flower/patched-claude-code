// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";import{Hfe}from"./chunk-z19c0r2b.js";import{w}from"./chunk-6bm6jz2w.js";function S1t(){if(Hfe())return!1;if(!s.CLAUDE_CODE_EXPERIMENTAL_OBSERVER_AGENTS)return!1;if(!w("tengu_observer_agents_enabled",!0))return!1;return!0}function n9a(){if(!S1t())return!1;if(!w("tengu_observer_subagent_fanout",!0))return!1;return!0}function r9a(){return w("tengu_keen_umbrella",!1)}
export{S1t,n9a,r9a};
