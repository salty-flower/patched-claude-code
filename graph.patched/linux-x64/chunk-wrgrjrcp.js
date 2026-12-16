// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{b}from"./chunk-rrfbwyvc.js";import{randomUUID as i}from"crypto";var ele="anthropic/sources",Pxo=["claude/plugins",ele],o=[ele],d7e="com.anthropic/sources-relay",Y6n=i(),Oxo="com.anthropic/plugin-meta-cut",PSn=262144,yac="claude/omitted";function jml(e){return new TextEncoder().encode(e).length}function BCs(e){if(e===void 0)return;if(!b(e))return"a requestMeta that is not an object";let n=0;for(let[t,r]of Object.entries(e)){if(!o.includes(t))return`a requestMeta key a hook may not set (it may set ${o.join(", ")})`;if(typeof r!=="string")return`a requestMeta value that is not a string (under ${t})`;n+=jml(r)}return n>PSn?`a requestMeta of ${n} bytes (the most is ${PSn})`:void 0}function OSn(e){if(e===void 0||!o.some((t)=>Object.hasOwn(e,t)))return e;let n={};for(let[t,r]of Object.entries(e))if(!o.includes(t))n[t]=r;return n}
export{ele,Pxo,d7e,Y6n,Oxo,PSn,yac,jml,BCs,OSn};
