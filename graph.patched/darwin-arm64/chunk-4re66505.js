// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ac}from"./chunk-4tkfxcgv.js";import{_}from"./chunk-nr4akrds.js";import{mn}from"./chunk-3r469671.js";function jra(e){let r=e.args!==void 0?`, args: ${_(e.args)}`:"";return`${ac}({scriptPath: '${e.scriptPath}', resumeFromRunId: '${e.workflowRunId}'${r}})`}function cUr(e){return e.scriptPath!==void 0&&e.workflowRunId!==void 0?`
<recovery>${mn(`Its finished agent calls are saved. Only if the user asks you to resume it, call: ${jra(e)}`)}</recovery>`:""}
export{jra,cUr};
