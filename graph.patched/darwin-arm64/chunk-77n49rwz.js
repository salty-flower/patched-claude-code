// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{$s}from"./chunk-c3zv5pw1.js";import{S,ir}from"./chunk-4kmw6xf3.js";import{NO}from"./chunk-qq8v3ew9.js";var e=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;function Jqs(n){return NO(n)||typeof n==="string"&&e.test(n)}function Ae(n){if(n==null)return;return/^[A-Za-z0-9_-]{1,128}$/.test(n)&&(Jqs(n)||$s(n)===n)?ir(n):S("nonconforming")}function DZn(n){return ir(n.map((t)=>Ae(t)).join(","))}
export{Jqs,Ae,DZn};
