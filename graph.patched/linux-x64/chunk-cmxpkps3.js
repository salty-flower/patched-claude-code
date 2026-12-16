// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{k,Y}from"./chunk-dw4qt6hy.js";import{v}from"./chunk-942w3q9z.js";import{lstat as n,readlink as s,realpath as a}from"fs/promises";import{dirname as m,join as l,resolve as c,sep as i}from"path";var f=i+l("claude","versions")+i;async function f_o(r){if(v()==="windows")return!0;try{return await e(r,await n(r))}catch(t){return Y(t)}}async function e(r,t){if(!t.isSymbolicLink())return!1;let o=await s(r);return c(m(r),o).includes(f)}async function ycn(r){let t=await a(r);return t.endsWith(".js")||t.includes("node_modules")}async function uFd(r){if(v()==="windows")return!0;try{let t=await n(r);if(!t.isSymbolicLink())return!1;return await e(r,t)||await ycn(r)}catch(t){if(k(t)!==void 0)return!1;throw t}}
export{f_o,ycn,uFd};
