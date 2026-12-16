// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var t=null,o=null,r=new Set;function J6d(e,n){t=e,o=n}function GXa(e){return t?.(e)??null}function n8e(e){return o?.(e)??null}function hNe(e){return r.add(e),()=>r.delete(e)}function Pdr(e){let n;for(let i of r)try{i(e)}catch(u){n??={error:u}}if(n)throw n.error}
export{J6d,GXa,n8e,hNe,Pdr};
