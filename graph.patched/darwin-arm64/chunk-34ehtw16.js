// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Zt}from"./chunk-1ap64ez1.js";import{q_t}from"./chunk-qdkreb8g.js";function S1t(s,r){let{tools:n,toolAliases:i}=s,t=n.filter((e)=>e.mcpInfo?.serverName===q_t&&e.mcpInfo.toolName===r&&e.mcpInfo.serverType==="sdk"),o=t.length===1?t[0]:void 0;if(!o||Zt(n,o.name,i)!==o)return;return o}
export{S1t};
