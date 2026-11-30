// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Mf,M,P,U,u}from"./chunk-j7rrrdnv.js";import{_}from"./chunk-625sh1p3.js";import{et}from"./chunk-42ndaqnr.js";import{p}from"./chunk-qrtx2q6a.js";var t=1,f=65536,r=p(()=>Mf().min(0).default(0)),m=p(()=>u({version:Mf()})),n=p(()=>u({version:P(t),generation:Mf().min(1),appliedBeforeFirstAsk:M(),outcome:U(["applied","partial"]),filesApplied:r(),filesRefused:r(),settingsWritten:M().default(!1),replacedForeign:r(),writtenAtMs:Mf().min(0)}));function Tyi(o){let e=n().safeParse({...o,version:t});if(!e.success)throw Error("home ready row is off-schema");return Buffer.from(_(e.data))}function Yso(o){if(o.length>f)return{ok:!1,reason:"oversize"};let e=et(o.toString("utf8"),!1),s=m().safeParse(e);if(s.success&&s.data.version!==t)return{ok:!1,reason:"unsupported_version"};let a=n().safeParse(e);if(!a.success)return{ok:!1,reason:"malformed"};let{version:l,...i}=a.data;return{ok:!0,ready:i}}
export{Tyi,Yso};
