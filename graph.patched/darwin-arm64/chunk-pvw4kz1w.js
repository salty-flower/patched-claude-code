// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{G_}from"./chunk-ybt7e6zb.js";import{va}from"./chunk-knzy7mqk.js";var a=null;function ced(e){a=e}async function ued(){let e=va().hostedTabsReader??a;if(e===null||G_())return;let r=await e();return Array.isArray(r)?r.filter((o)=>typeof o?.tabId==="number"&&typeof o?.url==="string"):void 0}
export{ced,ued};
