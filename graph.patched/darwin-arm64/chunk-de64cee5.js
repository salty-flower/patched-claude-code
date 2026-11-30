// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{fe}from"./chunk-4kmw6xf3.js";import{l}from"./chunk-twrxk7nz.js";class Bb extends Error{constructor(e){super(e);this.name="ResumeRefusedError"}}function get(e){if(e.refused!==void 0)throw l("tengu_repl_mode_resume_refused",{why:fe(e.refusedWhy)}),new Bb(e.refused)}
export{Bb,get};
