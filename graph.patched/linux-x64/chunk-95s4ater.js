// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var B8e=10,j8e=2000;function W8e(m,n,t=Date.now){let e=m,o=t();function r(){let k=t(),u=Math.floor((k-o)/n);if(u>0)e=Math.min(m,e+u),o+=u*n}return{tryConsume(){if(r(),e>0)return e--,!0;return!1},tokens(){return r(),e},msUntilToken(){if(r(),e>0)return 0;return Math.max(0,o+n-t())}}}
export{B8e,j8e,W8e};
