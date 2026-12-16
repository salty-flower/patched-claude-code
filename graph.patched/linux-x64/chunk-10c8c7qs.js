// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Iue}from"./chunk-0vw37yd3.js";class n{converted=new WeakMap;lookup(e){return this.converted.get(e)}remember(e,t){this.converted.set(e,t)}reset(){this.converted=new WeakMap}}var r=new n;function YK(e){let t=r.lookup(e);if(t)return t;let o=Iue(e,{unrepresentable:"throw"});return r.remember(e,o),o}
export{YK};
