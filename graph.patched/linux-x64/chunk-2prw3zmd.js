// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{K}from"./chunk-kpsx6rkm.js";import{Ho}from"./chunk-xygbzv11.js";import{qh}from"./chunk-757mw3zq.js";import{wqn}from"./chunk-d4vsmh7a.js";import{sep as s}from"path";function aun(t){if(K())return null;let n=`${wqn()}${s}`,r=".output";if(t.startsWith(n)&&t.endsWith(r)){let e=t.slice(n.length,-r.length);if(e.length>0&&e.length<=20&&/^[a-zA-Z0-9_-]+$/.test(e))return e}return null}function Hml(t){if(t?.file_path?.startsWith(qh()))return"Reading Plan";if(t?.file_path&&aun(t.file_path))return"Read agent output";return"Read"}function E0i(t){if(!t?.file_path)return null;let n=aun(t.file_path);if(n)return n;return Ho(t.file_path)}function Pyo(t){return typeof t.content==="string"&&t.content.endsWith(`
`)&&typeof t.startLine==="number"&&typeof t.totalLines==="number"&&Math.max(1,t.startLine)+t.numLines>t.totalLines?t.numLines-1:t.numLines}function Lml(t){return t.numLines===0||t.content===""&&t.startLine>1&&t.startLine===t.totalLines}
export{Pyo,Lml,aun,Hml,E0i};
