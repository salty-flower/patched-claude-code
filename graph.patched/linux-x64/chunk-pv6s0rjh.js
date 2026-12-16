// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_i}from"./chunk-4xg7wryp.js";import{w,Tr}from"./chunk-rmwzrnq2.js";import{wC}from"./chunk-gt93hpx9.js";var e=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;function QDi(n){return wC(n)||typeof n==="string"&&e.test(n)}function Ce(n){if(n==null)return;return/^[A-Za-z0-9_-]{1,128}$/.test(n)&&(QDi(n)||_i(n)===n)?Tr(n):w("nonconforming")}function uRo(n){return Tr(n.map((t)=>Ce(t)).join(","))}
export{QDi,Ce,uRo};
