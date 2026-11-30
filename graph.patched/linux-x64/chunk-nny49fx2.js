// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{AI,zko,sKt,mpn}from"./chunk-6rxnkj86.js";function Z_(n,i,o){let g=zko(AI),e=sKt(n,i,g);if(e===void 0){let t=`${n}:${i}`,d=AI.loggedShortcutFallbacks;if(!d.has(t))d.add(t),mpn(n,i,o,"action_not_found");return o}return e===null?"":e}
export{Z_};
