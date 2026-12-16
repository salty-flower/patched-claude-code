// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{Mfe}from"./chunk-whq6dad7.js";function VRt(){let e=r.CLAUDE_CODE_WORKFLOW_SUBAGENT_MODEL;if(!e||e.toLowerCase()==="inherit")return;if(r.CLAUDE_CODE_SUBAGENT_MODEL_FORCE&&Mfe("CLAUDE_CODE_WORKFLOW_SUBAGENT_MODEL")?.trim()!==e)return;return e}
export{VRt};
