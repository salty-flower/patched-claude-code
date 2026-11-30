// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var o=0xffffffffffffffffn;function ea(i){let n=BigInt(i);return n===0n||n===-1n||n===o||n===1n<<64n}function XNt(i,n){return!ea(i.ino)&&i.dev===n.dev&&i.ino===n.ino}function FH(i,n){return!ea(i.ino)&&!ea(n.ino)&&i.ino!==n.ino}
export{ea,XNt,FH};
