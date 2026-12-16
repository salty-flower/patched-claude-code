// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Pd}from"./chunk-at7pzr81.js";import{mt}from"./chunk-6q7q1ef8.js";import{jtn}from"./chunk-7es3m2fb.js";import{_z}from"./chunk-5vm01pq1.js";import{bo}from"./chunk-1d95beg5.js";function evt(f,t,i,m){let e=jtn(t);if(e===null||!_z(e)||t.some((n)=>n!==e&&n.name===e.name))return;let c=bo(Pd,m),r=f.filter((n)=>mt(n,c)),o=r[0]?.mcpInfo;return r.length!==1||i!==void 0&&Object.hasOwn(i,c)||o?.serverName!==e.name||o.toolName!==m||o.scope!==e.config.scope||o.serverType!==e.config.type||o.hiddenFromModel===!0?void 0:r[0]}
export{evt};
