// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{De}from"./chunk-qapb48jn.js";import{kl,Fn}from"./chunk-kpsx6rkm.js";import{s}from"./chunk-xc5r471z.js";function Pl(){if(!De(process.env.CLAUDE_CODE_COORDINATOR_MODE))return!1;if(kl()&&!Fn()&&!s.CLAUDE_CODE_REMOTE)return!1;return!0}function iae(e){return Pl()&&e.agentId===void 0}
export{Pl,iae};
