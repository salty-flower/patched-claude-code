// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ac}from"./chunk-ndksr4a2.js";import{_}from"./chunk-6h7haswc.js";import{hn}from"./chunk-2g5mx34m.js";function noa(e){let r=e.args!==void 0?`, args: ${_(e.args)}`:"";return`${ac}({scriptPath: '${e.scriptPath}', resumeFromRunId: '${e.workflowRunId}'${r}})`}function X$r(e){return e.scriptPath!==void 0&&e.workflowRunId!==void 0?`
<recovery>${hn(`Its finished agent calls are saved. Only if the user asks you to resume it, call: ${noa(e)}`)}</recovery>`:""}
export{noa,X$r};
