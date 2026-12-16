// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{C,u}from"./chunk-sdc2yvh4.js";import{s_e}from"./chunk-zcwbv349.js";import{f}from"./chunk-m9cwgt3r.js";import{Obe}from"./chunk-4ccx156t.js";var o=60000,r=1800000,t=2592000000,i=f(()=>u({recurringFrac:C().min(0).max(1),recurringCapMs:C().int().min(0).max(r),oneShotMaxMs:C().int().min(0).max(r),oneShotFloorMs:C().int().min(0).max(r),oneShotMinuteMod:C().int().min(1).max(60),recurringMaxAgeMs:C().int().min(0).max(t).default(Obe.recurringMaxAgeMs),cacheLeadMs:C().int().min(0).max(60000).default(Obe.cacheLeadMs)}).refine((n)=>n.oneShotFloorMs<=n.oneShotMaxMs));function w4(){let n=s_e("tengu_kairos_cron_config",Obe,o),e=i().safeParse(n);return e.success?e.data:Obe}
export{w4};
