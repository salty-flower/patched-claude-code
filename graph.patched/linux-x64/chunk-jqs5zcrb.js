// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{$f}from"./chunk-t964wspj.js";var e="self_hosted_runner_";function YUo(n){return n.startsWith(e)}function lNr(n){return $f([...n]).some(YUo)}function BQi(n){return $f([n]).filter((t)=>!YUo(t)).join(",")}function jQi(n){if(n===void 0)return!1;let t=typeof n==="string"?n:String(n);return $f([t]).some(YUo)}function X2l(n){let t=n.tools;if(t===void 0)return n;let o=typeof t==="string"?t:String(t);if(!jQi(o))return typeof t==="string"?n:{...n,tools:o};return{...n,tools:BQi(o)}}
export{YUo,lNr,BQi,jQi,X2l};
