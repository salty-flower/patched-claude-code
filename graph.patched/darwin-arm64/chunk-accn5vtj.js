// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{wH}from"./chunk-0tke9r7c.js";class lie extends Error{constructor(e){super(e);this.name="SwarmPaneError"}}var t=/\p{Cc}/u;function qNd(e){return t.test(e)}function Kis(e){let n=t.exec(e);if(n){let o=wH(n[0],0);throw new lie(`Refusing to send command containing control character U+${o.toString(16).padStart(4,"0").toUpperCase()} to terminal pane`)}}function g_o(e){return e==="tmux"||e==="iterm2"}
export{lie,qNd,Kis,g_o};
