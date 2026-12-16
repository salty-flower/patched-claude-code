// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{z2e}from"./chunk-m89hvyt4.js";var j9o=["CHERRY_PICK_HEAD","REVERT_HEAD"],E=2;async function KJr(i,t,p){let e=new Set;if(t.length===0||!await z2e(i))return e;let s=await Promise.all(t.map((o)=>p(["show-ref","--exists",o]))),r=!1;for(let[o,n]of s.entries())if(n===0)e.add(t[o]);else if(n!==E)r=!0;return e.size===0&&r?null:e}
export{j9o,KJr};
