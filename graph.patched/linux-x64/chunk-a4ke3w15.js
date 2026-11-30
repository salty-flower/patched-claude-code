// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var r=null,t=null,o=new Set;function kzl(e,n){r=e,t=n}function eta(e){return r?.(e)??null}function wBe(e){return t?.(e)??null}function KHo(e){o.add(e)}function LHr(e){let n;for(let i of o)try{i(e)}catch(u){n??={error:u}}if(n)throw n.error}
export{kzl,eta,wBe,KHo,LHr};
