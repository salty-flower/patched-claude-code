// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";import{Hre}from"./chunk-xygbzv11.js";function s$e(){let e=s.CLAUDE_CODE_WORKFLOW_SUBAGENT_MODEL;if(!e||e.toLowerCase()==="inherit")return;if(s.CLAUDE_CODE_SUBAGENT_MODEL_FORCE&&Hre("CLAUDE_CODE_WORKFLOW_SUBAGENT_MODEL")?.trim()!==e)return;return e}
export{s$e};
