// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var t=new WeakMap,i=0;function jct(d){let n=d.client;if(n==null)return;let e=t.get(n);if(e===void 0)e=++i,t.set(n,e);return e}
export{jct};
