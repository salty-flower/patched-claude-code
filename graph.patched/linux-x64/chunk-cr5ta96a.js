// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{vp}from"./chunk-as9tw47w.js";import{Kc}from"./chunk-vv59x3n8.js";function d7l(n){if(vp())return;return n.remoteSessionName??n.standaloneAgentContext?.name}function aTt(n,t){let e=n.standaloneAgentContext;if(!Kc(t).some((o)=>e?.[o]!==t[o]))return n;return{...n,standaloneAgentContext:{...e,name:e?.name??"",...t}}}
export{d7l,aTt};
