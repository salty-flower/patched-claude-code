// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var t=null,o=null,r=new Set;function U8d(e,n){t=e,o=n}function del(e){return t?.(e)??null}function _8e(e){return o?.(e)??null}function HNe(e){return r.add(e),()=>r.delete(e)}function _ur(e){let n;for(let i of r)try{i(e)}catch(u){n??={error:u}}if(n)throw n.error}
export{U8d,del,_8e,HNe,_ur};
