// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{M3n}from"./chunk-ym63qnxp.js";import{R}from"./chunk-5kq44zrd.js";function _Be(e){let r=e.strippedDangerousRules;if(e.alwaysAllowRules.command===void 0&&r?.command===void 0&&e.connectorCardAllows===void 0)return e;return{...e,alwaysAllowRules:{...e.alwaysAllowRules,command:void 0},...r&&{strippedDangerousRules:{...r,command:void 0}},...e.connectorCardAllows&&{connectorCardAllows:void 0}}}function kMe(e){let r=_Be(e);return r.pollEventDeliveryGuard===!0?r:{...r,pollEventDeliveryGuard:!0}}function vea(e,r){if(r.length===0)return e;return{...e,alwaysAllowRules:{...e.alwaysAllowRules,command:R([...e.alwaysAllowRules.command||[],...r])}}}function Tea(e,r){if(r.length===0)return e;return{...e,alwaysDenyRules:{...e.alwaysDenyRules,command:R([...e.alwaysDenyRules.command||[],...r])}}}function Swn(e,r,a,o){if(!o?.replaceCommandRules&&!o?.replaceDenyRules&&o?.frozenCommandDenies===void 0&&r.length===0&&a.length===0)return e;return()=>{let s=e(),t=typeof o?.replaceCommandRules==="function"?o.replaceCommandRules():o?.replaceCommandRules,n=s.toolPermissionContext.pollEventDeliveryGuard===!0?s.toolPermissionContext:t?{...s.toolPermissionContext,alwaysAllowRules:{...s.toolPermissionContext.alwaysAllowRules,command:r}}:vea(s.toolPermissionContext,r),l=o?.replaceDenyRules?{...n,alwaysDenyRules:{...n.alwaysDenyRules,command:[...a,...n.turnDisallowedTools??[]]}}:o?.frozenCommandDenies!==void 0?{...n,alwaysDenyRules:{...n.alwaysDenyRules,command:R([...o.frozenCommandDenies,...n.alwaysDenyRules.command??[],...a])}}:Tea(n,a);return{...s,toolPermissionContext:l}}}var SB="ReadMcpResourceDirTool",UGl=`
List the direct children of a directory resource on an MCP server.
- server: The name of the MCP server to read from
- uri: The URI of the directory resource

Only usable against a server that has declared support for directory listing. The listing is not recursive.
`,BGl=`
List the direct children of a directory resource on an MCP server (\`resources/directory/read\`).

Parameters:
- server (required): The name of the MCP server to read from
- uri (required): The URI of the directory resource

The listing is not recursive. Each entry carries its own \`uri\`; subdirectories appear with mimeType "${M3n}" \u2014 call this tool again on a subdirectory's \`uri\` to descend.

Only usable against a server that has declared support for directory listing; other servers return an error.
`;var Xd="ReadMcpResourceTool",jGl=`
Reads a specific resource from an MCP server.
- server: The name of the MCP server to read from
- uri: The URI of the resource to read

Usage examples:
- Read a resource from a server: \`readMcpResource({ server: "myserver", uri: "my-resource-uri" })\`
`,WGl=`
Reads a specific resource from an MCP server, identified by server name and resource URI.

Parameters:
- server (required): The name of the MCP server from which to read the resource
- uri (required): The URI of the resource to read
`;
export{_Be,kMe,vea,Tea,Swn,SB,UGl,BGl,Xd,jGl,WGl};
