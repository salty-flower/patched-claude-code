// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{fv}from"./chunk-d17vf8gk.js";import{a}from"./chunk-maknrb5e.js";import{ag}from"./chunk-rkap53dk.js";import{E8t,hb}from"./chunk-6bm6jz2w.js";import{mo,_Wt}from"./chunk-bqhgd24a.js";import{A5,Yoe,ypr,G0n}from"./chunk-6cmyhe8b.js";import{j0e}from"./chunk-thhg508g.js";var m3r="https://claude.ai/settings/data-privacy-controls";function h3r(){let e=_Wt();return e===void 0?void 0:ag(e)}async function usd({credentials:e,storageV5:o}){if(!hb()||!E8t()||await ypr(e))return!1;let[r,n]=await Promise.all([A5(e),Yoe(e)]);if(!r.success)return!1;return G0n(r.data,o,e),r.data.grove_enabled===null&&n.success&&!n.data.notice_is_grace_period}async function sgd(e){if(!await usd(e))return;a("tengu_grove_print_viewed",{dismissable:!1});let o=h3r();fv(j0e()==="consentService"?`
[ACTION REQUIRED] We've updated our Consumer Terms and Privacy Policy. You must run \`claude\` to review the updated terms.

`:`
[ACTION REQUIRED] We've updated our Consumer Terms and Privacy Policy. You'll need to accept them at ${m3r}${o===void 0?"":` as ${o}`} to continue.

`),await mo(1)}
export{m3r,h3r,usd,sgd};
