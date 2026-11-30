// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var r,a;function n(){if(r!==void 0&&a==="external")return r;return a="external",r=[],r}function p0a(){return n().map((e)=>e.id)}function m0a(e){for(let t of n()){let o=t.digests.find((i)=>i.sha256===e);if(o)return{template:t,label:o.label}}return}function hen(e){return n().find((t)=>t.id===e)}function G3r(e){return e.event==="PreToolUse"}function z3r(){return!0}
export{p0a,m0a,hen,G3r,z3r};
