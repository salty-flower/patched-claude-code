// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Il}from"./chunk-gdrbqp6n.js";import{cjt}from"./chunk-kcm16sy3.js";import{ur}from"./chunk-zzxp7c3b.js";import{mt}from"./chunk-3t6577ew.js";import{tz}from"./chunk-931herfb.js";function hit(f,t,i,m){let e=cjt(t);if(e===null||!tz(e)||t.some((n)=>n!==e&&n.name===e.name))return;let c=ur(Il,m),r=f.filter((n)=>mt(n,c)),o=r[0]?.mcpInfo;return r.length!==1||i!==void 0&&Object.hasOwn(i,c)||o?.serverName!==e.name||o.toolName!==m||o.scope!==e.config.scope||o.serverType!==e.config.type||o.hiddenFromModel===!0?void 0:r[0]}
export{hit};
