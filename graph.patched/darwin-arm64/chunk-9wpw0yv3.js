// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{b}from"./chunk-qyjf3j8y.js";import{randomUUID as i}from"crypto";var dle="anthropic/sources",Pxo=["claude/plugins",dle],o=[dle],bYe="com.anthropic/sources-relay",Dqn=i(),Lxo="com.anthropic/plugin-meta-cut",awn=262144,ucc="claude/omitted";function h_l(e){return new TextEncoder().encode(e).length}function gHs(e){if(e===void 0)return;if(!b(e))return"a requestMeta that is not an object";let n=0;for(let[t,r]of Object.entries(e)){if(!o.includes(t))return`a requestMeta key a hook may not set (it may set ${o.join(", ")})`;if(typeof r!=="string")return`a requestMeta value that is not a string (under ${t})`;n+=h_l(r)}return n>awn?`a requestMeta of ${n} bytes (the most is ${awn})`:void 0}function lwn(e){if(e===void 0||!o.some((t)=>Object.hasOwn(e,t)))return e;let n={};for(let[t,r]of Object.entries(e))if(!o.includes(t))n[t]=r;return n}
export{dle,Pxo,bYe,Dqn,Lxo,awn,ucc,h_l,gHs,lwn};
