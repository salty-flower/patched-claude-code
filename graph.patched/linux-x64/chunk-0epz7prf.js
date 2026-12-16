// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ha,Ost}from"./chunk-y5rkjbq4.js";import{X}from"./chunk-tgpf61y4.js";import{o1,mni,oTa,eGt}from"./chunk-e7v5b1rc.js";function fqe(){return eGt()||o1(ha,Ost())}function YZi(){if(!fqe())return null;if(oTa()&&!o1(ha,Ost()))return mni;return"--chrome is blocked by your organization's MCP policy (an enterprise MCP config or a deniedMcpServers entry)."}function yBo(r){let{mode:e,isBypassPermissionsModeAvailable:o}=X(r);return e==="bypassPermissions"||e==="plan"&&o}
export{fqe,YZi,yBo};
