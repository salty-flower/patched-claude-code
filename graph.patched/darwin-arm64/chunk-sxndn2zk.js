// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{pv}from"./chunk-2gg16mh3.js";import{l}from"./chunk-twrxk7nz.js";import{cg}from"./chunk-hbrwk192.js";import{X8t,_b}from"./chunk-0sar3p2s.js";import{mr,Gjt}from"./chunk-yc52gktf.js";import{M3,ise,tmo,g0n}from"./chunk-z8jnx6ee.js";import{ZLe}from"./chunk-djmg485v.js";var d9o="https://claude.ai/settings/data-privacy-controls";function c9o(){let e=Gjt();return e===void 0?void 0:cg(e)}async function bad({credentials:e,storageV5:o}){if(!_b()||!X8t()||await tmo(e))return!1;let[r,n]=await Promise.all([M3(e),ise(e)]);if(!r.success)return!1;return g0n(r.data,o,e),r.data.grove_enabled===null&&n.success&&!n.data.notice_is_grace_period}async function hyd(e){if(!await bad(e))return;l("tengu_grove_print_viewed",{dismissable:!1});let o=c9o();pv(ZLe()==="consentService"?`
[ACTION REQUIRED] We've updated our Consumer Terms and Privacy Policy. You must run \`claude\` to review the updated terms.

`:`
[ACTION REQUIRED] We've updated our Consumer Terms and Privacy Policy. You'll need to accept them at ${d9o}${o===void 0?"":` as ${o}`} to continue.

`),await mr(1)}
export{d9o,c9o,bad,hyd};
