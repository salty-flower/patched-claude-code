// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{f}from"./chunk-4kmw6xf3.js";import{d}from"./chunk-kn4g4q73.js";import{qe}from"./chunk-0sar3p2s.js";import{t}from"./chunk-7f9wwz2z.js";import{Nr}from"./chunk-ggw9fgdz.js";async function t$t(o,r,n){try{await Promise.all([qe((e)=>e.managedSettingsNoticeSeenOrg===o?e:{...e,managedSettingsNoticeSeenOrg:o},n),Nr("remote_managed_settings_login_notice",{surface:f(r)})])}catch(e){t(`managed settings notice: not recorded as shown: ${d(e)}`,{level:"error"})}}
export{t$t};
