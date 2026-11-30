// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function zg(){return!0}function hh(){return typeof Bun<"u"&&Bun.isStandaloneExecutable===!0}function Yqo(){if(!zg()||hh())return!1;let n=Bun.main;if(Gva(n))return!1;return/\.[cm]?tsx?$/.test(n)}function Gva(n){return/^(?:\/\$bunfs|[a-z]:[\\/]~BUN)(?:[\\/]|$)/i.test(n)}
export{zg,hh,Yqo,Gva};
