// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{f}from"./chunk-50aq63vs.js";import{d}from"./chunk-8wjf2a0h.js";import{qe}from"./chunk-6bm6jz2w.js";import{t}from"./chunk-625sh1p3.js";import{No}from"./chunk-za45hsjw.js";async function CFt(o,r,n){try{await Promise.all([qe((e)=>e.managedSettingsNoticeSeenOrg===o?e:{...e,managedSettingsNoticeSeenOrg:o},n),No("remote_managed_settings_login_notice",{surface:f(r)})])}catch(e){t(`managed settings notice: not recorded as shown: ${d(e)}`,{level:"error"})}}
export{CFt};
