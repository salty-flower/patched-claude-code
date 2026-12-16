// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function die(t,n){return`${t}@${n}`}function mgi(t){return t.replace(/%|[^\x20-\x7e]/gu,(n)=>encodeURIComponent(n))}function tas(t,n){let e=Date.now();return`${t}-${e}@${n}`}
export{die,mgi,tas};
