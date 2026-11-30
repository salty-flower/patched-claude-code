// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ga}from"./chunk-1szmrbw7.js";import{KC,Qw}from"./chunk-bkhq5d6w.js";function yNe(e,r){return`${ga(e)??""}/${ga(r)??""}`}function eds(e){return ga(e)??""}function War({serverName:e,toolName:r,mcpTaskId:o,toolUseId:s,pollIntervalMs:a,abortController:n,backgroundedToDeliverMessage:i,protocol:p,driveAbortController:l,ttlExpiresAt:d}){let t=KC("mcp_task");return{...Qw(t,"mcp_task",yNe(e,r),s),type:"mcp_task",status:"running",serverName:e,toolName:r,mcpTaskId:o??t,mcpStatus:"working",pollIntervalMs:a,abortController:n,backgroundedToDeliverMessage:i,protocol:p,driveAbortController:l,ttlExpiresAt:d}}
export{yNe,eds,War};
