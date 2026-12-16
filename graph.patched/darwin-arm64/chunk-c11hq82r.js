// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_A}from"./chunk-61bc9zsg.js";import{l}from"./chunk-8b9dd5cn.js";import{l_n,ag}from"./chunk-zcwbv349.js";import{cg}from"./chunk-0tke9r7c.js";import{br}from"./chunk-872997pb.js";import{A6t}from"./chunk-4emvr1d8.js";import{YJ,Sme,mGo,woo}from"./chunk-bpj7qem7.js";import{OVe}from"./chunk-zw59qzf0.js";var zHr="https://claude.ai/settings/data-privacy-controls";function VHr(){let e=A6t();return e===void 0?void 0:cg(e)}async function zgc({credentials:e,storageV5:o}){if(!ag()||!l_n()||await mGo(e))return!1;let[r,n]=await Promise.all([YJ(e),Sme(e)]);if(!r.success)return!1;return woo(r.data,o,e),r.data.grove_enabled===null&&n.success&&!n.data.notice_is_grace_period}async function yHc(e,o){if(!await zgc(e))return;l("tengu_grove_print_viewed",{dismissable:!1});let r=OVe()==="consentService",n=(t)=>r?`
[ACTION REQUIRED] We've updated our Consumer Terms and Privacy Policy. You must run \`claude\` to review the updated terms.

`:`
[ACTION REQUIRED] We've updated our Consumer Terms and Privacy Policy. You'll need to accept them at ${zHr}${t===void 0?"":` as ${t}`} to continue.

`;_A(n(VHr())),await o({message:n(void 0).trim(),reason:r?"consumer_terms_review_in_terminal":"consumer_terms_accept_on_web"}),await br(1)}
export{zHr,VHr,zgc,yHc};
