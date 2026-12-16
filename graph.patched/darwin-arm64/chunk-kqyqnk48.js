// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function Xh(){return process.versions?.bun!==void 0}function V_(){return typeof Bun<"u"&&Bun.isStandaloneExecutable===!0}function BPs(){if(!Xh()||V_())return!1;let n=Bun.main;if(OAr(n))return!1;return/\.[cm]?tsx?$/.test(n)}function OAr(n){return/^(?:\/\$bunfs|[a-z]:[\\/]~BUN)(?:[\\/]|$)/i.test(n)}
export{Xh,V_,BPs,OAr};
