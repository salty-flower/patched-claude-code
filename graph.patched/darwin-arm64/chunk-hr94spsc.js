// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{He}from"./chunk-h5r42mbr.js";import{kl,Fn}from"./chunk-bhankhfx.js";import{s}from"./chunk-e49737k9.js";function Ol(){if(!He(process.env.CLAUDE_CODE_COORDINATOR_MODE))return!1;if(kl()&&!Fn()&&!s.CLAUDE_CODE_REMOTE)return!1;return!0}function yae(e){return Ol()&&e.agentId===void 0}
export{Ol,yae};
