// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var Evt="claude-md-or-agents-md";var d={none:"managed-only",claude:"claude-md","agents-fallback":"claude-md-or-agents-md",both:"claude-md-and-agents-md"};function rRn(e){if(e===void 0)return;return(typeof e==="string"?d[e]:void 0)??"claude-md"}var GFr=["claude-md","claude-md-or-agents-md","claude-md-and-agents-md","managed-only"];var sRn=(e)=>GFr.find((o)=>o===e)??Evt;export{Evt,rRn,GFr,sRn};
