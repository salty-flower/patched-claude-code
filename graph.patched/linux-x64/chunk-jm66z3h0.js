// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var r=new WeakMap;class Lgr{last=0;add(e){this.last++,r.set(e,{order:this,number:this.last})}skip(){this.last++}endsAt(e){return e.number===this.last}}function Mel(e){return r.get(e)}function Del(e,t){let n=r.get(e);if(n)r.set(t,n)}function Lel(e,t){return e?.order===t?.order&&e?.number===(t&&t.number+1)}
export{Lgr,Mel,Del,Lel};
