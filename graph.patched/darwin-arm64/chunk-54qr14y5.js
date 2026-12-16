// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{xee,a}from"./chunk-g34f0fj3.js";import{t}from"./chunk-nr4akrds.js";import{O}from"./chunk-9vf5ftvd.js";import{kl}from"./chunk-htezy8b1.js";function kxt(o){return o.hook.type==="callback"&&o.hook.internal===!0}function OLd(o,r){if(kl()){let n=o.filter(kxt),e=o.length-n.length;if(e>0)t(`Hooks: ${e} ${r} ${O(e,"hook")} from settings or plugins not run: claude mcp serve --transport http never runs them (intended)`,{level:"warn"}),a(xee(r),"not_run_in_tool_server_daemon",{num_dropped:e});return n}return o}
export{kxt,OLd};
