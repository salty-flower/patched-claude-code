// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Od}from"./chunk-zvx2pca9.js";import{mt}from"./chunk-kncwt8ak.js";import{unn}from"./chunk-txvh1jgf.js";import{wG}from"./chunk-hrmvfgtx.js";import{fo}from"./chunk-2ka6c5j2.js";function yEt(f,t,i,m){let e=unn(t);if(e===null||!wG(e)||t.some((n)=>n!==e&&n.name===e.name))return;let c=fo(Od,m),r=f.filter((n)=>mt(n,c)),o=r[0]?.mcpInfo;return r.length!==1||i!==void 0&&Object.hasOwn(i,c)||o?.serverName!==e.name||o.toolName!==m||o.scope!==e.config.scope||o.serverType!==e.config.type||o.hiddenFromModel===!0?void 0:r[0]}
export{yEt};
