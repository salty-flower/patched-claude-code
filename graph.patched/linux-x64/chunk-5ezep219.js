// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function Fdt(t){return typeof t==="string"?t:t.findLast((e)=>e.type==="text")?.text||""}
export{Fdt};
