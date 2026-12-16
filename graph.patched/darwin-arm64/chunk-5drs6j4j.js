// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{G}from"./chunk-kznr7yj4.js";import{ko,hm}from"./chunk-2ka6c5j2.js";function Sis(o,n){if(o.type!=="pending")return!1;let t=ko(o.name);return!n.some((r)=>hm(r,o.name,t))}async function TUn(o,n,t){let{maxWaitMs:r,until:s}=t,i=(e)=>e.clients.some((a)=>n(a,e));if(!i(o()))return;let p=Date.now()+r;while(Date.now()<p){await G(50);let e=o();if(s?.(e)||!i(e))return}}
export{Sis,TUn};
