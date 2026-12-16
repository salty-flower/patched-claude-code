// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var o=0xffffffffffffffffn;function ii(i){let n=BigInt(i);return n===0n||n===-1n||n===o||n===1n<<64n}function gFt(i,n){return!ii(i.ino)&&i.dev===n.dev&&i.ino===n.ino}function OI(i,n){return!ii(i.ino)&&!ii(n.ino)&&i.ino!==n.ino&&!0}export{ii,gFt,OI};
