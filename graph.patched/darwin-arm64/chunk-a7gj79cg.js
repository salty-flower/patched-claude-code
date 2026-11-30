// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{V}from"./chunk-bhankhfx.js";import{Lr}from"./chunk-bvxf13mq.js";import{Jh}from"./chunk-9aesj5mt.js";import{iqn}from"./chunk-rg6d76jz.js";import{sep as s}from"path";function Dun(t){if(V())return null;let n=`${iqn()}${s}`,r=".output";if(t.startsWith(n)&&t.endsWith(r)){let e=t.slice(n.length,-r.length);if(e.length>0&&e.length<=20&&/^[a-zA-Z0-9_-]+$/.test(e))return e}return null}function r_l(t){if(t?.file_path?.startsWith(Jh()))return"Reading Plan";if(t?.file_path&&Dun(t.file_path))return"Read agent output";return"Read"}function bNi(t){if(!t?.file_path)return null;let n=Dun(t.file_path);if(n)return n;return Lr(t.file_path)}function WSr(t){return typeof t.content==="string"&&t.content.endsWith(`
`)&&typeof t.startLine==="number"&&typeof t.totalLines==="number"&&Math.max(1,t.startLine)+t.numLines>t.totalLines?t.numLines-1:t.numLines}function o_l(t){return t.numLines===0||t.content===""&&t.startLine>1&&t.startLine===t.totalLines}
export{WSr,o_l,Dun,r_l,bNi};
