// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{MD,ees,lan,tFn}from"./chunk-yr0ce8s4.js";function kw(n,i,o){let g=ees(MD),e=lan(n,i,g);if(e===void 0){let t=`${n}:${i}`,d=MD.loggedShortcutFallbacks;if(!d.has(t))d.add(t),tFn(n,i,o,"action_not_found");return o}return e===null?"":e}
export{kw};
