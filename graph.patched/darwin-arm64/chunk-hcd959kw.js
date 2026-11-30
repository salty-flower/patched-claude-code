// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var r=null,t=null,o=new Set;function M6l(e,n){r=e,t=n}function Gna(e){return r?.(e)??null}function I1e(e){return t?.(e)??null}function ZNr(e){o.add(e)}function RNo(e){let n;for(let i of o)try{i(e)}catch(u){n??={error:u}}if(n)throw n.error}
export{M6l,Gna,I1e,ZNr,RNo};
