// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{V}from"./chunk-fq96j556.js";import{Kr}from"./chunk-hy32pez9.js";import{Fwo}from"./chunk-y6pr6mpy.js";import{Fve}from"./chunk-b1qv69nv.js";import{sep as s}from"path";function _0n(n){if(V())return null;let t=`${Fwo()}${s}`,r=".output";if(n.startsWith(t)&&n.endsWith(r)){let e=n.slice(t.length,-r.length);if(e.length>0&&e.length<=20&&/^[a-zA-Z0-9_-]+$/.test(e))return e}return null}function uwd(n){if(Fve(n?.file_path))return"Reading Plan";if(n?.file_path&&_0n(n.file_path))return"Read agent output";return"Read"}function SIa(n){if(!n?.file_path)return null;let t=_0n(n.file_path);if(t)return t;return Kr(n.file_path)}function g0n(n){return typeof n.content==="string"&&n.content.endsWith(`
`)&&typeof n.startLine==="number"&&typeof n.totalLines==="number"&&Math.max(1,n.startLine)+n.numLines>n.totalLines?n.numLines-1:n.numLines}function cwd(n){return n.numLines===0||n.content===""&&n.startLine>1&&n.startLine===n.totalLines}
export{g0n,cwd,_0n,uwd,SIa};
