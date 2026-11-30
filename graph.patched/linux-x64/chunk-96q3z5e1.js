// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{v,u}from"./chunk-j7rrrdnv.js";import{vae}from"./chunk-6bm6jz2w.js";import{p}from"./chunk-qrtx2q6a.js";import{uue}from"./chunk-pwabmnks.js";var o=60000,r=1800000,t=2592000000,i=p(()=>u({recurringFrac:v().min(0).max(1),recurringCapMs:v().int().min(0).max(r),oneShotMaxMs:v().int().min(0).max(r),oneShotFloorMs:v().int().min(0).max(r),oneShotMinuteMod:v().int().min(1).max(60),recurringMaxAgeMs:v().int().min(0).max(t).default(uue.recurringMaxAgeMs),cacheLeadMs:v().int().min(0).max(60000).default(uue.cacheLeadMs)}).refine((n)=>n.oneShotFloorMs<=n.oneShotMaxMs));function oG(){let n=vae("tengu_kairos_cron_config",uue,o),e=i().safeParse(n);return e.success?e.data:uue}
export{oG};
