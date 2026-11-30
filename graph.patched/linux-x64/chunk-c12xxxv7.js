// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{fe}from"./chunk-50aq63vs.js";import{a}from"./chunk-maknrb5e.js";class $b extends Error{constructor(e){super(e);this.name="ResumeRefusedError"}}function eet(e){if(e.refused!==void 0)throw a("tengu_repl_mode_resume_refused",{why:fe(e.refusedWhy)}),new $b(e.refused)}
export{$b,eet};
