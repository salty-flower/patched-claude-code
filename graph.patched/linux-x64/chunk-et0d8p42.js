// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{WD}from"./chunk-da2eq5at.js";import{D,W}from"./chunk-xmqx6azt.js";W();function JT(o,c,u=!1){D(()=>{let n=o.current;if(!n)return;let e=WD(n);if(!c){if(u&&e.activeElement===n)e.blur();return}return e.focus(n),e.subscribe(()=>{let t=o.current;if(!t||e.activeElement===t)return;if(!e.activeElement){e.focus(t);return}let r=t.parentNode;while(r){if(r===e.activeElement){e.focus(t);return}r=r.parentNode}})},[c,o,u])}
export{JT};
