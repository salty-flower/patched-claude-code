// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Z6e}from"./chunk-0ffy34k4.js";var NYo=["CHERRY_PICK_HEAD","REVERT_HEAD"],E=2;async function VQr(i,t,p){let e=new Set;if(t.length===0||!await Z6e(i))return e;let s=await Promise.all(t.map((o)=>p(["show-ref","--exists",o]))),r=!1;for(let[o,n]of s.entries())if(n===0)e.add(t[o]);else if(n!==E)r=!0;return e.size===0&&r?null:e}
export{NYo,VQr};
