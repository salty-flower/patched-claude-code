// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ve}from"./chunk-jrabtc4a.js";import{nG,aLt}from"./chunk-mwmz1mec.js";import{Jhn}from"./chunk-v1kyay09.js";import{XR}from"./chunk-630bab41.js";function gse(){let e=ve(),r=Jhn();return aLt(e,r)&&(e||r||XR())}function Pgd(){return!1}function ssi(e){if(e===void 0||!("betas"in e)||!gse())return;let r=String(e.betas??"").split(",").map((t)=>t.trim()).filter(Boolean);return r.includes(nG.header)?void 0:{betas:[...r,nG.header]}}
export{gse,Pgd,ssi};
