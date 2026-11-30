// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Zf}from"./chunk-28vknbwp.js";var e="self_hosted_runner_";function kco(n){return n.startsWith(e)}function YZo(n){return Zf([...n]).some(kco)}function _di(n){return Zf([n]).filter((t)=>!kco(t)).join(",")}function ydi(n){if(n===void 0)return!1;let t=typeof n==="string"?n:String(n);return Zf([t]).some(kco)}function DVa(n){let t=n.tools;if(t===void 0)return n;let o=typeof t==="string"?t:String(t);if(!ydi(o))return typeof t==="string"?n:{...n,tools:o};return{...n,tools:_di(o)}}
export{kco,YZo,_di,ydi,DVa};
