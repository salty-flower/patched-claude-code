// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{eR}from"./chunk-v1kyay09.js";import{r}from"./chunk-yqe5b9pc.js";import{ro}from"./chunk-m89hvyt4.js";import{ue}from"./chunk-2am632e4.js";import{ks}from"./chunk-2ga4c95m.js";import{Ro}from"./chunk-crkfqaak.js";import{Coe,bC}from"./chunk-hsgfjjar.js";import{ovd}from"./chunk-bdv2j0gp.js";async function rGo(){let[e,t]=await Promise.all([bC(),eR("tengu_ccr_bundle_seed_enabled")]),o=ro(ue())!==null&&!Ro("ldr")&&(r.CCR_ENABLE_BUNDLE||t);if(!o)return{cloneViable:!1,bundleSeedEnabled:o};return{cloneViable:e!==null&&!Coe(e)&&(!ks(e.host)||await ovd(e.owner,e.name)),bundleSeedEnabled:o}}
export{rGo};
