// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Hf,M,O,U,u}from"./chunk-e8dbbm3k.js";import{_}from"./chunk-7f9wwz2z.js";import{et}from"./chunk-namydd0b.js";import{p}from"./chunk-9d17dr18.js";var t=1,f=65536,r=p(()=>Hf().min(0).default(0)),m=p(()=>u({version:Hf()})),n=p(()=>u({version:O(t),generation:Hf().min(1),appliedBeforeFirstAsk:M(),outcome:U(["applied","partial"]),filesApplied:r(),filesRefused:r(),settingsWritten:M().default(!1),replacedForeign:r(),writtenAtMs:Hf().min(0)}));function YSi(o){let e=n().safeParse({...o,version:t});if(!e.success)throw Error("home ready row is off-schema");return Buffer.from(_(e.data))}function jir(o){if(o.length>f)return{ok:!1,reason:"oversize"};let e=et(o.toString("utf8"),!1),s=m().safeParse(e);if(s.success&&s.data.version!==t)return{ok:!1,reason:"unsupported_version"};let a=n().safeParse(e);if(!a.success)return{ok:!1,reason:"malformed"};let{version:l,...i}=a.data;return{ok:!0,ready:i}}
export{YSi,jir};
