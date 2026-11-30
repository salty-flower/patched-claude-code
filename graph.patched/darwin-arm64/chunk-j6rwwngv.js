// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{v,u}from"./chunk-e8dbbm3k.js";import{Lae}from"./chunk-0sar3p2s.js";import{p}from"./chunk-9d17dr18.js";import{Cue}from"./chunk-ryqcryvs.js";var o=60000,r=1800000,t=2592000000,i=p(()=>u({recurringFrac:v().min(0).max(1),recurringCapMs:v().int().min(0).max(r),oneShotMaxMs:v().int().min(0).max(r),oneShotFloorMs:v().int().min(0).max(r),oneShotMinuteMod:v().int().min(1).max(60),recurringMaxAgeMs:v().int().min(0).max(t).default(Cue.recurringMaxAgeMs),cacheLeadMs:v().int().min(0).max(60000).default(Cue.cacheLeadMs)}).refine((n)=>n.oneShotFloorMs<=n.oneShotMaxMs));function f2(){let n=Lae("tengu_kairos_cron_config",Cue,o),e=i().safeParse(n);return e.success?e.data:Cue}
export{f2};
