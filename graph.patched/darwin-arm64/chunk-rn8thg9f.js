// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Lc}from"./chunk-9hwsjstj.js";import{_}from"./chunk-7f9wwz2z.js";import{dn}from"./chunk-9zjcfq69.js";function Epi(e){let r=e.args!==void 0?`, args: ${_(e.args)}`:"";return`${Lc}({scriptPath: '${e.scriptPath}', resumeFromRunId: '${e.workflowRunId}'${r}})`}function _nr(e){return e.scriptPath!==void 0&&e.workflowRunId!==void 0?`
<recovery>${dn(`Its finished agent calls are saved. Only if the user asks you to resume it, call: ${Epi(e)}`)}</recovery>`:""}
export{Epi,_nr};
