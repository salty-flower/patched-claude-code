// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Il}from"./chunk-y1egswwb.js";import{NWt}from"./chunk-9mz299yw.js";import{no}from"./chunk-5j155as6.js";import{mt}from"./chunk-1ap64ez1.js";import{dG}from"./chunk-92h5tkmy.js";function Mit(f,t,i,m){let e=NWt(t);if(e===null||!dG(e)||t.some((n)=>n!==e&&n.name===e.name))return;let c=no(Il,m),r=f.filter((n)=>mt(n,c)),o=r[0]?.mcpInfo;return r.length!==1||i!==void 0&&Object.hasOwn(i,c)||o?.serverName!==e.name||o.toolName!==m||o.scope!==e.config.scope||o.serverType!==e.config.type||o.hiddenFromModel===!0?void 0:r[0]}
export{Mit};
