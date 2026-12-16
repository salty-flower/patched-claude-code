// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ho}from"./chunk-rdtzmcha.js";import{Wwt}from"./chunk-0tke9r7c.js";function XGi(t,n){let e=ho(t),r=n.map(ho).sort(),s=Wwt(e,r.map((d)=>({name:d})),{maxEditDistance:2});if(s)return`No MCP server named "${e}". Did you mean "${s}"? Run \`claude mcp list\` to see all.`;if(r.length===0)return`No MCP server named "${e}". Run \`claude mcp add\` to add one.`;let o=8,a=r.slice(0,o).join(", "),i=r.length>o?` (and ${r.length-o} more \u2014 run \`claude mcp list\` to see all)`:"";return`No MCP server named "${e}". Configured servers: ${a}${i}`}function MTr(t,n,e){if(e&&n.length===0)return`No MCP server named "${ho(t)}". ${".mcp.json servers are awaiting approval \u2014 run `claude` in this directory to review them."}`;return XGi(t,n)+(e?` (${".mcp.json servers are awaiting approval \u2014 run `claude` in this directory to review them."})`:"")}
export{XGi,MTr};
