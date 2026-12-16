// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Jl}from"./chunk-e87mrgwm.js";import{hg}from"./chunk-kay0d4j5.js";import{rH}from"./chunk-rnhy3ths.js";function Bx(e,r){if(r.type==="sdk"&&rH(r))return"sdk";if(Jl(r)||o(e,r.scope))return"plugin";return r.scope}function K$n(e){return{name:e.serverName,source:e.source??(e.pluginTelemetry!==void 0||o(e.serverName,e.scope??"dynamic")?"plugin":e.serverType==="sdk"?"sdk":e.scope??"dynamic")}}function Xos(e){return{...K$n(e),...e.opensMcpApp&&{opens_mcp_app:!0}}}function o(e,r){return r==="dynamic"&&hg.ownerOfKey(e)!==void 0}
export{Bx,K$n,Xos};
