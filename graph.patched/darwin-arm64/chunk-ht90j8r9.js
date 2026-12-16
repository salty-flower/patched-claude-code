// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Vue}from"./chunk-y5m6e9fd.js";class n{converted=new WeakMap;lookup(e){return this.converted.get(e)}remember(e,t){this.converted.set(e,t)}reset(){this.converted=new WeakMap}}var r=new n;function nV(e){let t=r.lookup(e);if(t)return t;let o=Vue(e,{unrepresentable:"throw"});return r.remember(e,o),o}
export{nV};
