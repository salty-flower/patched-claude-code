// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,P,u}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";import{Qp}from"./chunk-e87mrgwm.js";import{S}from"./chunk-v1kyay09.js";import{On,Al}from"./chunk-ydtc05rq.js";var o=f(()=>P(u({marketplace:n(),plugin:n()})));function KYs(){let e=S("tengu_harbor_ledger",[]),r=o().safeParse(e);return r.success?r.data:[]}function Lre(){return!0}function M1t(){if(!S("tengu_harbor",!1))return!0;let e=Al("allow_channels");return e!==null&&e!=="cache_miss"&&e!=="route_missing"}function V2o(e){if(!e)return!1;let{name:r,marketplace:t}=Qp(e);if(!t)return!1;return KYs().some((l)=>l.plugin===r&&l.marketplace===t)}
export{KYs,Lre,M1t,V2o};
