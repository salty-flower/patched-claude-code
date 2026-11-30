// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Wgn}from"./chunk-5s68n7sp.js";function w8(e,n){return e.config.scope===n.scope&&e.config.pluginSource===n.pluginSource&&e.config.readFrom===n.readFrom?e:{...e,config:n}}function Wls(e,n){let o=Wgn(e.config),r=n?.find((i)=>i.name===e.name&&Wgn(i.config)===o);return r===void 0?e:w8(e,r.config)}
export{w8,Wls};
