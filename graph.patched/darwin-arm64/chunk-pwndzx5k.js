// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Cp}from"./chunk-vhg2t003.js";import{Vc}from"./chunk-bz6j7ztn.js";function EQl(n){if(Cp())return;return n.remoteSessionName??n.standaloneAgentContext?.name}function PCt(n,t){let e=n.standaloneAgentContext;if(!Vc(t).some((o)=>e?.[o]!==t[o]))return n;return{...n,standaloneAgentContext:{...e,name:e?.name??"",...t}}}
export{EQl,PCt};
