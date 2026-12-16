// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{k,X}from"./chunk-gxs6n6hw.js";import{E}from"./chunk-sqsdnyej.js";import{lstat as n,readlink as s,realpath as a}from"fs/promises";import{dirname as m,join as l,resolve as c,sep as i}from"path";var f=i+l("claude","versions")+i;async function myo(r){if(E()==="windows")return!0;try{return await e(r,await n(r))}catch(t){return X(t)}}async function e(r,t){if(!t.isSymbolicLink())return!1;let o=await s(r);return c(m(r),o).includes(f)}async function Jcn(r){let t=await a(r);return t.endsWith(".js")||t.includes("node_modules")}async function uUd(r){if(E()==="windows")return!0;try{let t=await n(r);if(!t.isSymbolicLink())return!1;return await e(r,t)||await Jcn(r)}catch(t){if(k(t)!==void 0)return!1;throw t}}
export{myo,Jcn,uUd};
