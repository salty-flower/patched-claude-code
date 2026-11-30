// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{X}from"./chunk-vcrhhta4.js";import{K5,hSs,UIi,TAt}from"./chunk-bqhgd24a.js";import{da,Knt}from"./chunk-x10td8jw.js";function OHe(){return TAt()||K5(da,Knt())}function Eli(){if(!OHe())return null;if(UIi()&&!K5(da,Knt()))return hSs;return"--chrome is blocked by your organization's MCP policy (an enterprise MCP config or a deniedMcpServers entry)."}function qdr(r){let{mode:e,isBypassPermissionsModeAvailable:o}=X(r);return e==="bypassPermissions"||e==="plan"&&o}
export{OHe,Eli,qdr};
