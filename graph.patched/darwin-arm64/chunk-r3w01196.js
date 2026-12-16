// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ca,P,H,B,u}from"./chunk-sdc2yvh4.js";import{_}from"./chunk-nr4akrds.js";import{qe}from"./chunk-6wy1rb4n.js";import{f}from"./chunk-m9cwgt3r.js";var t=1,m=65536,r=f(()=>ca().min(0).default(0)),p=f(()=>u({version:ca()})),n=f(()=>u({version:H(t),generation:ca().min(1),appliedBeforeFirstAsk:P(),outcome:B(["applied","partial"]),filesApplied:r(),filesRefused:r(),settingsWritten:P().default(!1),replacedForeign:r(),writtenAtMs:ca().min(0)}));function afa(o){let e=n().safeParse({...o,version:t});if(!e.success)throw Error("home ready row is off-schema");return Buffer.from(_(e.data))}function pGr(o){if(o.length>m)return{ok:!1,reason:"oversize"};let e=qe(o.toString("utf8"),!1),s=p().safeParse(e);if(s.success&&s.data.version!==t)return{ok:!1,reason:"unsupported_version"};let a=n().safeParse(e);if(!a.success)return{ok:!1,reason:"malformed"};let{version:l,...i}=a.data;return{ok:!0,ready:i}}
export{afa,pGr};
