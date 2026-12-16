// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{WXs}from"./chunk-872997pb.js";function eDo(e,t){if(t<=0||e.length<=t)return e;let s=e.length-t;for(let{fromIdx:r,toIdx:n}of WXs(e))if(s>r&&s<=n){s=r;break}return e.slice(s)}
export{eDo};
