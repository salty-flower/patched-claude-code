// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{w9n}from"./chunk-2837nmmx.js";import{R}from"./chunk-hb5923nq.js";function x1e(e){let r=e.strippedDangerousRules;if(e.alwaysAllowRules.command===void 0&&r?.command===void 0&&e.connectorCardAllows===void 0)return e;return{...e,alwaysAllowRules:{...e.alwaysAllowRules,command:void 0},...r&&{strippedDangerousRules:{...r,command:void 0}},...e.connectorCardAllows&&{connectorCardAllows:void 0}}}function MMe(e){let r=x1e(e);return r.pollEventDeliveryGuard===!0?r:{...r,pollEventDeliveryGuard:!0}}function mna(e,r){if(r.length===0)return e;return{...e,alwaysAllowRules:{...e.alwaysAllowRules,command:R([...e.alwaysAllowRules.command||[],...r])}}}function hna(e,r){if(r.length===0)return e;return{...e,alwaysDenyRules:{...e.alwaysDenyRules,command:R([...e.alwaysDenyRules.command||[],...r])}}}function Kwn(e,r,a,o){if(!o?.replaceCommandRules&&!o?.replaceDenyRules&&o?.frozenCommandDenies===void 0&&r.length===0&&a.length===0)return e;return()=>{let s=e(),t=typeof o?.replaceCommandRules==="function"?o.replaceCommandRules():o?.replaceCommandRules,n=s.toolPermissionContext.pollEventDeliveryGuard===!0?s.toolPermissionContext:t?{...s.toolPermissionContext,alwaysAllowRules:{...s.toolPermissionContext.alwaysAllowRules,command:r}}:mna(s.toolPermissionContext,r),l=o?.replaceDenyRules?{...n,alwaysDenyRules:{...n.alwaysDenyRules,command:[...a,...n.turnDisallowedTools??[]]}}:o?.frozenCommandDenies!==void 0?{...n,alwaysDenyRules:{...n.alwaysDenyRules,command:R([...o.frozenCommandDenies,...n.alwaysDenyRules.command??[],...a])}}:hna(n,a);return{...s,toolPermissionContext:l}}}var v1="ReadMcpResourceDirTool",e6l=`
List the direct children of a directory resource on an MCP server.
- server: The name of the MCP server to read from
- uri: The URI of the directory resource

Only usable against a server that has declared support for directory listing. The listing is not recursive.
`,t6l=`
List the direct children of a directory resource on an MCP server (\`resources/directory/read\`).

Parameters:
- server (required): The name of the MCP server to read from
- uri (required): The URI of the directory resource

The listing is not recursive. Each entry carries its own \`uri\`; subdirectories appear with mimeType "${w9n}" \u2014 call this tool again on a subdirectory's \`uri\` to descend.

Only usable against a server that has declared support for directory listing; other servers return an error.
`;var Jd="ReadMcpResourceTool",n6l=`
Reads a specific resource from an MCP server.
- server: The name of the MCP server to read from
- uri: The URI of the resource to read

Usage examples:
- Read a resource from a server: \`readMcpResource({ server: "myserver", uri: "my-resource-uri" })\`
`,o6l=`
Reads a specific resource from an MCP server, identified by server name and resource URI.

Parameters:
- server (required): The name of the MCP server from which to read the resource
- uri (required): The URI of the resource to read
`;
export{x1e,MMe,mna,hna,Kwn,v1,e6l,t6l,Jd,n6l,o6l};
