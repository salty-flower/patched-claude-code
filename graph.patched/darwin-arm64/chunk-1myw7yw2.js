// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Bf}from"./chunk-j5yspwp5.js";var e="self_hosted_runner_";function YUo(n){return n.startsWith(e)}function hFr(n){return Bf([...n]).some(YUo)}function kea(n){return Bf([n]).filter((t)=>!YUo(t)).join(",")}function Aea(n){if(n===void 0)return!1;let t=typeof n==="string"?n:String(n);return Bf([t]).some(YUo)}function u3l(n){let t=n.tools;if(t===void 0)return n;let o=typeof t==="string"?t:String(t);if(!Aea(o))return typeof t==="string"?n:{...n,tools:o};return{...n,tools:kea(o)}}
export{YUo,hFr,kea,Aea,u3l};
