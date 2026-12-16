// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Xa}from"./chunk-4vx7ys99.js";import{jR,bk}from"./chunk-dy4fbays.js";function v4e(t,r){return`${Xa(t)??""}/${Xa(r)??""}`}function S7s(t){return Xa(t)??""}function VVr({serverName:t,toolName:r,mcpTaskId:o,toolUseId:n,pollIntervalMs:s,abortController:a,backgroundedToDeliverMessage:i,protocol:p,driveAbortController:c,ttlExpiresAt:l}){let e=jR("mcp_task");return{...bk(e,"mcp_task",v4e(t,r),n),type:"mcp_task",status:"running",serverName:t,toolName:r,mcpTaskId:o??e,mcpStatus:"working",pollIntervalMs:s,abortController:a,backgroundedToDeliverMessage:i,protocol:p,driveAbortController:c,ttlExpiresAt:l}}
export{v4e,S7s,VVr};
