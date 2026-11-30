// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{G}from"./chunk-knv8t9y0.js";import{wr,yf}from"./chunk-zzxp7c3b.js";import{Pl}from"./chunk-f95pwas4.js";import{Tye}from"./chunk-as6str7k.js";function bOs(o,e){if(o.type!=="pending")return!1;let n=wr(o.name);return!e.some((t)=>yf(t,o.name,n))}async function kOs(o,e,n){let{maxWaitMs:t,until:s}=n,i=(r)=>r.clients.some((p)=>e(p,r));if(!i(o()))return;let c=Date.now()+t;while(Date.now()<c){await G(50);let r=o();if(s?.(r)||!i(r))return}}function B4i(o){return o.some(YQe)}function YQe(o){return"role"in o.config&&o.config.role==="comms"}function Agn(o){return o.mcpInfo?.role==="comms"}function XQe(o){if(Pl())return o.filter((e)=>!Agn(e));return o}async function Nqt(o){if(!Pl())return;await kOs(o,(e,n)=>bOs(e,n.tools)&&!YQe(e),{maxWaitMs:Tye})}
export{bOs,kOs,B4i,YQe,Agn,XQe,Nqt};
