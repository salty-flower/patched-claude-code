// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{da,M,x,B,u}from"./chunk-pkcz3wzh.js";import{_}from"./chunk-6h7haswc.js";import{qe}from"./chunk-0x0p1dj0.js";import{f}from"./chunk-m2j3hc35.js";var t=1,m=65536,r=f(()=>da().min(0).default(0)),p=f(()=>u({version:da()})),n=f(()=>u({version:x(t),generation:da().min(1),appliedBeforeFirstAsk:M(),outcome:B(["applied","partial"]),filesApplied:r(),filesRefused:r(),settingsWritten:M().default(!1),replacedForeign:r(),writtenAtMs:da().min(0)}));function bca(o){let e=n().safeParse({...o,version:t});if(!e.success)throw Error("home ready row is off-schema");return Buffer.from(_(e.data))}function tGr(o){if(o.length>m)return{ok:!1,reason:"oversize"};let e=qe(o.toString("utf8"),!1),s=p().safeParse(e);if(s.success&&s.data.version!==t)return{ok:!1,reason:"unsupported_version"};let a=n().safeParse(e);if(!a.success)return{ok:!1,reason:"malformed"};let{version:l,...i}=a.data;return{ok:!0,ready:i}}
export{bca,tGr};
