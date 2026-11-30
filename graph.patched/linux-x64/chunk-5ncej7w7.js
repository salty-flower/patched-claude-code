// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ga}from"./chunk-fwpv4cc7.js";import{KA,Xw}from"./chunk-ekfnqr8w.js";function lNe(e,r){return`${ga(e)??""}/${ga(r)??""}`}function Jas(e){return ga(e)??""}function aao({serverName:e,toolName:r,mcpTaskId:o,toolUseId:s,pollIntervalMs:a,abortController:n,backgroundedToDeliverMessage:i,protocol:p,driveAbortController:l,ttlExpiresAt:d}){let t=KA("mcp_task");return{...Xw(t,"mcp_task",lNe(e,r),s),type:"mcp_task",status:"running",serverName:e,toolName:r,mcpTaskId:o??t,mcpStatus:"working",pollIntervalMs:a,abortController:n,backgroundedToDeliverMessage:i,protocol:p,driveAbortController:l,ttlExpiresAt:d}}
export{lNe,Jas,aao};
