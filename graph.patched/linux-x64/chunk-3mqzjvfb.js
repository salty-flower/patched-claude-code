// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ya}from"./chunk-rbkrywjk.js";import{FR,yk}from"./chunk-7cpx77c6.js";function c4e(t,r){return`${Ya(t)??""}/${Ya(r)??""}`}function kYs(t){return Ya(t)??""}function Fzr({serverName:t,toolName:r,mcpTaskId:o,toolUseId:n,pollIntervalMs:s,abortController:a,backgroundedToDeliverMessage:i,protocol:p,driveAbortController:c,ttlExpiresAt:l}){let e=FR("mcp_task");return{...yk(e,"mcp_task",c4e(t,r),n),type:"mcp_task",status:"running",serverName:t,toolName:r,mcpTaskId:o??e,mcpStatus:"working",pollIntervalMs:s,abortController:a,backgroundedToDeliverMessage:i,protocol:p,driveAbortController:c,ttlExpiresAt:l}}
export{c4e,kYs,Fzr};
