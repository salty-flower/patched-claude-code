// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";import{le}from"./chunk-eektcnv0.js";var n=le({scale:void 0},(e)=>{e.scale=void 0});function hMe(){let e=s.CLAUDE_CODE_JIT_POLICY_AFTER_STARTUP??1;if(typeof Bun<"u"&&typeof Bun.unsafe.setJITPolicy==="function")Bun.unsafe.setJITPolicy(e),n.scale=e;return e}function uea(){return n.scale}
export{hMe,uea};
