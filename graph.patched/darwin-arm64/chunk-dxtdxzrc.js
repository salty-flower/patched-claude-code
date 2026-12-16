// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var NFi=(t,o)=>Array.isArray(t)?t.flatMap((e)=>typeof e==="object"&&e!==null&&e.type==="text"?[String(e.text??"")]:[]).join(o):"";function k8(t){return typeof t==="string"?t:NFi(t,`
`)}
export{NFi,k8};
