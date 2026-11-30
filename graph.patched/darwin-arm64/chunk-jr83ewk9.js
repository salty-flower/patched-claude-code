// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{X}from"./chunk-p6f7y84z.js";import{Z3,Hws,IHi,qCt}from"./chunk-yc52gktf.js";import{da,aot}from"./chunk-mb2hfdd1.js";function j0e(){return qCt()||Z3(da,aot())}function wci(){if(!j0e())return null;if(IHi()&&!Z3(da,aot()))return Hws;return"--chrome is blocked by your organization's MCP policy (an enterprise MCP config or a deniedMcpServers entry)."}function zkt(r){let{mode:e,isBypassPermissionsModeAvailable:o}=X(r);return e==="bypassPermissions"||e==="plan"&&o}
export{j0e,wci,zkt};
