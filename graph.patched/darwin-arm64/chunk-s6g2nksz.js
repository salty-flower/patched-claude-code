// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function jit(t){return typeof t==="string"?t:t.findLast((e)=>e.type==="text")?.text||""}
export{jit};
