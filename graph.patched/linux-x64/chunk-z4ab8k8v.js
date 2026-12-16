// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{T,u}from"./chunk-pkcz3wzh.js";import{Yge}from"./chunk-v1kyay09.js";import{f}from"./chunk-m2j3hc35.js";import{ybe}from"./chunk-1xzs6mgv.js";var o=60000,r=1800000,t=2592000000,i=f(()=>u({recurringFrac:T().min(0).max(1),recurringCapMs:T().int().min(0).max(r),oneShotMaxMs:T().int().min(0).max(r),oneShotFloorMs:T().int().min(0).max(r),oneShotMinuteMod:T().int().min(1).max(60),recurringMaxAgeMs:T().int().min(0).max(t).default(ybe.recurringMaxAgeMs),cacheLeadMs:T().int().min(0).max(60000).default(ybe.cacheLeadMs)}).refine((n)=>n.oneShotFloorMs<=n.oneShotMaxMs));function c4(){let n=Yge("tengu_kairos_cron_config",ybe,o),e=i().safeParse(n);return e.success?e.data:ybe}
export{c4};
