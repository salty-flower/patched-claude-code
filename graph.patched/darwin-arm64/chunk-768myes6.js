// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var r=new WeakMap;class S$o{last=0;add(e){this.last++,r.set(e,{order:this,number:this.last})}skip(){this.last++}endsAt(e){return e.number===this.last}}function Q2l(e){return r.get(e)}function Z2l(e,t){let n=r.get(e);if(n)r.set(t,n)}function eGl(e,t){return e?.order===t?.order&&e?.number===(t&&t.number+1)}
export{S$o,Q2l,Z2l,eGl};
