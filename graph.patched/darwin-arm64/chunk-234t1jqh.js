// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ga,Vst}from"./chunk-49fbxjjk.js";import{Y}from"./chunk-x4bx1rd9.js";import{dB,yri,Uva,L2t}from"./chunk-872997pb.js";function A3e(){return L2t()||dB(ga,Vst())}function Dta(){if(!A3e())return null;if(Uva()&&!dB(ga,Vst()))return yri;return"--chrome is blocked by your organization's MCP policy (an enterprise MCP config or a deniedMcpServers entry)."}function SUt(r){let{mode:e,isBypassPermissionsModeAvailable:o}=Y(r);return e==="bypassPermissions"||e==="plan"&&o}
export{A3e,Dta,SUt};
