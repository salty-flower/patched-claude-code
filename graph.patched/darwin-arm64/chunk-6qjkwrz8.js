// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{W1}from"./chunk-0sar3p2s.js";import{ft}from"./chunk-tzv1r99n.js";import{In,$a}from"./chunk-5phkdm2a.js";import{pZe}from"./chunk-5het0wp7.js";import{d_o}from"./chunk-gyqex884.js";import{ADl,sQ}from"./chunk-vb261c0b.js";import{qWt}from"./chunk-tbmpk3tm.js";import{Zmn,lAr}from"./chunk-ars59ppf.js";import{Th}from"./chunk-d0p8py08.js";function n(e){return sQ()&&zin(e)!==void 0}function zel(e,r){try{if(!n(e))return!1;let o=$a("allow_connector_file_downloads");return o===null||qWt(o)==="policy_unread"&&!r}catch{return!1}}function gdr(e){return Th(e.config)!==void 0&&pZe(e.capabilities)&&sQ()}function ccs(e){return n(e.config)||sQ()&&d_o(e)!==void 0}function zin(e){let r=ADl(e);if(r!==void 0)return r;let o=lAr(e);return o===void 0||!Zmn()||!W1()||!In("allow_connector_file_downloads")?void 0:{via:"direct",mcpUrl:o.href,redirectedTo:ft().redirectedMcpAddresses.get(o.href)}}
export{zel,gdr,ccs,zin};
