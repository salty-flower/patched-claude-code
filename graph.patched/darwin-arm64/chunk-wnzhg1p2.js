// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{g_n}from"./chunk-pvz61t9y.js";function O8(e,n){return e.config.scope===n.scope&&e.config.pluginSource===n.pluginSource&&e.config.readFrom===n.readFrom?e:{...e,config:n}}function pcs(e,n){let o=g_n(e.config),r=n?.find((i)=>i.name===e.name&&g_n(i.config)===o);return r===void 0?e:O8(e,r.config)}
export{O8,pcs};
