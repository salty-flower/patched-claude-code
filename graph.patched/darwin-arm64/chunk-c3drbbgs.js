// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-gxs6n6hw.js";import{_}from"./chunk-nr4akrds.js";import{b8}from"./chunk-xnahrsve.js";function oZr(t){let r;try{r=_(t)}catch(n){return`value is not JSON data: ${d(n)}`}let e=r;if(typeof e!=="string")return`value is not JSON data: ${t===void 0?"undefined":`a ${typeof t}`}`;return e.length>b8?`the value is ${e.length} characters, over the ${b8} limit`:void 0}export{oZr};
