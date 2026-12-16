// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{availableParallelism as t}from"os";function ZWo(e,r=!1){return Math.min(16,Math.max(2,r?e*2:e-2))}var C5l=ZWo(t()),T5l=50,zra=1000,o=`Workflow agent() call cap reached (${zra}). This usually means a loop using budget.remaining() never terminates because `+"no token budget was set \u2014 remaining() returns Infinity when budget.total is null. "+"Add a hard iteration cap to the loop, or pass a token budget.";class Vra extends Error{constructor(){super(o);this.name="WorkflowAgentCapError"}}class Kra extends Error{constructor(e,r){super(`Workflow token budget exceeded (${e.toLocaleString()} / ${r.toLocaleString()} output tokens). Stopping further agent() calls. In-flight agents will complete; their results are preserved.`);this.name="WorkflowBudgetExceededError"}}
export{ZWo,C5l,T5l,zra,Vra,Kra};
