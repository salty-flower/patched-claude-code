// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,P,u}from"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";import{Qf}from"./chunk-hbrwk192.js";import{w}from"./chunk-0sar3p2s.js";import{In,$a}from"./chunk-5phkdm2a.js";var l=p(()=>P(u({marketplace:o(),plugin:o()})));function tcs(){let e=w("tengu_harbor_ledger",[]),n=l().safeParse(e);return n.success?n.data:[]}function uJ(){return!0}function gvt(){if(!w("tengu_harbor",!1))return!0;let e=$a("allow_channels");return e!==null&&e!=="cache_miss"&&e!=="route_missing"}function Ugo(e){if(!e)return!1;let{name:n,marketplace:r}=Qf(e);if(!r)return!1;return tcs().some((t)=>t.plugin===n&&t.marketplace===r)}
export{tcs,uJ,gvt,Ugo};
