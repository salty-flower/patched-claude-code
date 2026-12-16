// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{c9,Xb}from"./chunk-t77n7asy.js";import{Re}from"./chunk-3tyvygsn.js";var via=new Re(()=>new Set);function M9l(e,n){if(e.loadedFrom!=="bundled"||n.agentId!==void 0||![Xb,c9].includes(e.name))return;let s=via.of(n.session),t={typed:e.name===Xb?"/steward":"/ship"};return s.add(t),{[Symbol.dispose]:()=>void s.delete(t)}}
export{via,M9l};
