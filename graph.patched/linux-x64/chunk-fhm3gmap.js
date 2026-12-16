// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function qh(){return process.versions?.bun!==void 0}function Fg(){return typeof Bun<"u"&&Bun.isStandaloneExecutable===!0}function uIs(){if(!qh()||Fg())return!1;let n=Bun.main;if(ykr(n))return!1;return/\.[cm]?tsx?$/.test(n)}function ykr(n){return/^(?:\/\$bunfs|[a-z]:[\\/]~BUN)(?:[\\/]|$)/i.test(n)}
export{qh,Fg,uIs,ykr};
