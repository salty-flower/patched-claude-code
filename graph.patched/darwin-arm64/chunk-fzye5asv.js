// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{G}from"./chunk-55jjwvba.js";import{bo,wf}from"./chunk-5j155as6.js";import{Ol}from"./chunk-hr94spsc.js";import{$ye}from"./chunk-65rk1gq7.js";function GIs(o,e){if(o.type!=="pending")return!1;let n=bo(o.name);return!e.some((t)=>wf(t,o.name,n))}async function zIs(o,e,n){let{maxWaitMs:t,until:s}=n,i=(r)=>r.clients.some((p)=>e(p,r));if(!i(o()))return;let c=Date.now()+t;while(Date.now()<c){await G(50);let r=o();if(s?.(r)||!i(r))return}}function N3i(o){return o.some(cZe)}function cZe(o){return"role"in o.config&&o.config.role==="comms"}function n_n(o){return o.mcpInfo?.role==="comms"}function uZe(o){if(Ol())return o.filter((e)=>!n_n(e));return o}async function fqt(o){if(!Ol())return;await zIs(o,(e,n)=>GIs(e,n.tools)&&!cZe(e),{maxWaitMs:$ye})}
export{GIs,zIs,N3i,cZe,n_n,uZe,fqt};
