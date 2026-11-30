// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Qf}from"./chunk-0ww1p0kj.js";var e="self_hosted_runner_";function Ydr(n){return n.startsWith(e)}function oZr(n){return Qf([...n]).some(Ydr)}function vli(n){return Qf([n]).filter((t)=>!Ydr(t)).join(",")}function Tli(n){if(n===void 0)return!1;let t=typeof n==="string"?n:String(n);return Qf([t]).some(Ydr)}function iKa(n){let t=n.tools;if(t===void 0)return n;let o=typeof t==="string"?t:String(t);if(!Tli(o))return typeof t==="string"?n:{...n,tools:o};return{...n,tools:vli(o)}}
export{Ydr,oZr,vli,Tli,iKa};
