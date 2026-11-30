// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var Vui="error details withheld for this workflow",qui="This workflow run hides its script, and its record of that could not be read or written, so nothing was run.";function Aur(r){return`Run ${r} hides its script, so its script is not shown here; the resume runs only the script the run was launched with.`}function Cur(r){return r.type!=="workflow_log"}function Yui(r){let{promptPreview:e,phaseTitle:t,...o}=r,s=t!==void 0&&o.phaseIndex!==void 0;return{...o,...s&&{phaseTitle:`phase ${o.phaseIndex}`},...o.error!==void 0&&{error:"error details withheld for this workflow"}}}function h4a(r){return r.map((e)=>e.type==="workflow_phase"?{...e,title:`phase ${e.index}`}:Yui(e))}
export{Vui,qui,Aur,Cur,Yui,h4a};
