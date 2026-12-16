// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Si}from"./chunk-59vr3p8v.js";import{w,Cr}from"./chunk-xw6rnqhx.js";import{kv}from"./chunk-snn8tefe.js";var e=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;function LDi(n){return kv(n)||typeof n==="string"&&e.test(n)}function ve(n){if(n==null)return;return/^[A-Za-z0-9_-]{1,128}$/.test(n)&&(LDi(n)||Si(n)===n)?Cr(n):w("nonconforming")}function cHo(n){return Cr(n.map((t)=>ve(t)).join(","))}
export{LDi,ve,cHo};
