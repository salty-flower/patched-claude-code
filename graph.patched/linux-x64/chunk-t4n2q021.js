// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{h3,Vb}from"./chunk-n5b1z9tg.js";import{Re}from"./chunk-zc52keft.js";var $oa=new Re(()=>new Set);function P6l(e,n){if(e.loadedFrom!=="bundled"||n.agentId!==void 0||![Vb,h3].includes(e.name))return;let s=$oa.of(n.session),t={typed:e.name===Vb?"/steward":"/ship"};return s.add(t),{[Symbol.dispose]:()=>void s.delete(t)}}
export{$oa,P6l};
