// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Jl}from"./chunk-0tke9r7c.js";import{yg}from"./chunk-0cxpjrxc.js";import{a0}from"./chunk-k9tdnap9.js";function zH(e,r){if(r.type==="sdk"&&a0(r))return"sdk";if(Jl(r)||o(e,r.scope))return"plugin";return r.scope}function G$n(e){return{name:e.serverName,source:e.source??(e.pluginTelemetry!==void 0||o(e.serverName,e.scope??"dynamic")?"plugin":e.serverType==="sdk"?"sdk":e.scope??"dynamic")}}function xss(e){return{...G$n(e),...e.opensMcpApp&&{opens_mcp_app:!0}}}function o(e,r){return r==="dynamic"&&yg.ownerOfKey(e)!==void 0}
export{zH,G$n,xss};
