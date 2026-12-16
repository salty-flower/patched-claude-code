// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{b}from"./chunk-qyjf3j8y.js";var qod="anthropic/taskProgress";function zVr(r){if(!b(r))return;let{progress:o,total:e,phase:n,quietForS:t}=r,u={...s(o)&&{progress:o,...s(e)&&e>0&&{total:e}},...(n==="queued"||n==="starting")&&{phase:n},...s(t)&&t>=1&&{quiet_for_s:Math.floor(t)}};return Object.keys(u).length>0?u:void 0}function s(r){return typeof r==="number"&&r>=0&&r<=Number.MAX_SAFE_INTEGER}
export{qod,zVr};
