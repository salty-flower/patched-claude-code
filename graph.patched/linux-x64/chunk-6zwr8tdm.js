// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ye}from"./chunk-v1kyay09.js";import{K2e}from"./chunk-m89hvyt4.js";import{KSt}from"./chunk-hsgfjjar.js";function CTr(r){let o=ye(),t=r.toLowerCase();return o.githubRepoPaths?.[t]??[]}async function oGi(r,o){try{let t=await K2e(r);if(!t)return!1;let e=KSt(t);if(!e)return!1;return e.toLowerCase()===o.toLowerCase()}catch{return!1}}
export{CTr,oGi};
