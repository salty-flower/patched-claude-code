// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{bee,a}from"./chunk-dwtesng1.js";import{t}from"./chunk-6h7haswc.js";import{O}from"./chunk-s91452mx.js";import{bl}from"./chunk-szcnsthq.js";function Yxt(o){return o.hook.type==="callback"&&o.hook.internal===!0}function SOd(o,r){if(bl()){let n=o.filter(Yxt),e=o.length-n.length;if(e>0)t(`Hooks: ${e} ${r} ${O(e,"hook")} from settings or plugins not run: claude mcp serve --transport http never runs them (intended)`,{level:"warn"}),a(bee(r),"not_run_in_tool_server_daemon",{num_dropped:e});return n}return o}
export{Yxt,SOd};
