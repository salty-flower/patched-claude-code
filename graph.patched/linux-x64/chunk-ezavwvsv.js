// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{gx}from"./chunk-e87mrgwm.js";class Qse extends Error{constructor(e){super(e);this.name="SwarmPaneError"}}var t=/\p{Cc}/u;function TLd(e){return t.test(e)}function Xrs(e){let n=t.exec(e);if(n){let o=gx(n[0],0);throw new Qse(`Refusing to send command containing control character U+${o.toString(16).padStart(4,"0").toUpperCase()} to terminal pane`)}}function ogo(e){return e==="tmux"||e==="iterm2"}
export{Qse,TLd,Xrs,ogo};
