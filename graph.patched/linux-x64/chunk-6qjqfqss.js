// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-dw4qt6hy.js";import{_}from"./chunk-6h7haswc.js";import{m8}from"./chunk-qx5kn2sw.js";function gJr(t){let r;try{r=_(t)}catch(n){return`value is not JSON data: ${d(n)}`}let e=r;if(typeof e!=="string")return`value is not JSON data: ${t===void 0?"undefined":`a ${typeof t}`}`;return e.length>m8?`the value is ${e.length} characters, over the ${m8} limit`:void 0}export{gJr};
