// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Unc}from"./chunk-39pxrm5r.js";import{An}from"./chunk-p62fkppq.js";var r="(value set by your organization)";function $Et(e,t){if(t!=="managed")return e;return{...e,url:Unc(e.url)??r,...e.headers&&{headers:An(e.headers,()=>r)}}}function hJe(e){return e==="cached"?"pending":e}
export{$Et,hJe};
