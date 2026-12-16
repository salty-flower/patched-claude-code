// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{qt}from"./chunk-6q7q1ef8.js";import{VLt}from"./chunk-sezej8jt.js";function iZt(s,r,i=VLt){let{tools:n,toolAliases:d}=s,t=n.filter((e)=>e.mcpInfo?.serverName===i&&e.mcpInfo.toolName===r&&e.mcpInfo.serverType==="sdk"),o=t.length===1?t[0]:void 0;if(!o||qt(n,o.name,d)!==o)return;return o}
export{iZt};
