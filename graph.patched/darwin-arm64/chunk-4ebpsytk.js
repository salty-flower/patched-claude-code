// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Usc}from"./chunk-07bvef7d.js";import{Tn}from"./chunk-6d07eyj8.js";var r="(value set by your organization)";function eEt(e,t){if(t!=="managed")return e;return{...e,url:Usc(e.url)??r,...e.headers&&{headers:Tn(e.headers,()=>r)}}}function vJe(e){return e==="cached"?"pending":e}
export{eEt,vJe};
