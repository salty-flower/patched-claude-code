// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{j_}from"./chunk-8sz47e77.js";import{Aa}from"./chunk-80jvdws8.js";var a=null;function aQl(e){a=e}async function lQl(){let e=Aa().hostedTabsReader??a;if(e===null||j_())return;let r=await e();return Array.isArray(r)?r.filter((o)=>typeof o?.tabId==="number"&&typeof o?.url==="string"):void 0}
export{aQl,lQl};
