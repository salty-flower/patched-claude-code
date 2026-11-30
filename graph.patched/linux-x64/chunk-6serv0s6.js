// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ji}from"./chunk-111j0288.js";var a=null;function PXa(e){a=e}async function OXa(){let e=ji().hostedTabsReader??a;if(e===null)return;let r=await e();return Array.isArray(r)?r.filter((n)=>typeof n?.tabId==="number"&&typeof n?.url==="string"):void 0}
export{PXa,OXa};
