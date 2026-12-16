// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{K}from"./chunk-jrabtc4a.js";import{Vr}from"./chunk-w3wc579h.js";import{ISo}from"./chunk-x097m62q.js";import{TCe}from"./chunk-1y9qxxa3.js";import{sep as s}from"path";function b0n(n){if(K())return null;let t=`${ISo()}${s}`,r=".output";if(n.startsWith(t)&&n.endsWith(r)){let e=n.slice(t.length,-r.length);if(e.length>0&&e.length<=20&&/^[a-zA-Z0-9_-]+$/.test(e))return e}return null}function s_d(n){if(TCe(n?.file_path))return"Reading Plan";if(n?.file_path&&b0n(n.file_path))return"Read agent output";return"Read"}function Hxa(n){if(!n?.file_path)return null;let t=b0n(n.file_path);if(t)return t;return Vr(n.file_path)}function w0n(n){return typeof n.content==="string"&&n.content.endsWith(`
`)&&typeof n.startLine==="number"&&typeof n.totalLines==="number"&&Math.max(1,n.startLine)+n.numLines>n.totalLines?n.numLines-1:n.numLines}function r_d(n){return n.numLines===0||n.content===""&&n.startLine>1&&n.startLine===n.totalLines}
export{w0n,r_d,b0n,s_d,Hxa};
