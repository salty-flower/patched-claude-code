// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function aBr(e,r,n){let s=r.findLast((t)=>!/Pattern$|^Property$|^RestElement$/.test(t.type));if(!/^(AssignmentExpression|For)/.test(s?.type??""))return[];return e.properties.flatMap((t)=>t.type==="Property"&&t.shorthand&&t.value.type==="Identifier"?[[t.start,`${n.slice(t.key.start,t.key.end)}: `]]:[])}
export{aBr};
