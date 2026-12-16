// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ul}from"./chunk-x9aty54y.js";function AN(t){try{let r=t;if(r===null||typeof r!=="object"&&typeof r!=="function")return!1;for(let o=0;o<64;o++){if(Ul(r))return!1;let e=Reflect.getPrototypeOf(r);if(e===null)return!1;if(e===Error.prototype)return!0;r=e}return!1}catch{return!1}}function Y3a(t,r){try{return r.toStr(t)}catch{return r.errMsg(t)}}
export{AN,Y3a};
