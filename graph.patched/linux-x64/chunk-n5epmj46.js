// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Mc}from"./chunk-hwp46vfm.js";import{_}from"./chunk-625sh1p3.js";import{dn}from"./chunk-ykmfg9y7.js";function Xui(e){let r=e.args!==void 0?`, args: ${_(e.args)}`:"";return`${Mc}({scriptPath: '${e.scriptPath}', resumeFromRunId: '${e.workflowRunId}'${r}})`}function Sto(e){return e.scriptPath!==void 0&&e.workflowRunId!==void 0?`
<recovery>${dn(`Its finished agent calls are saved. Only if the user asks you to resume it, call: ${Xui(e)}`)}</recovery>`:""}
export{Xui,Sto};
