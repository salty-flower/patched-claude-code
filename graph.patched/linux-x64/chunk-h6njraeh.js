// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Dfn,J$i}from"./chunk-c0ckzd1n.js";import{L}from"./chunk-8wjf2a0h.js";import{zt}from"./chunk-6bm6jz2w.js";import{i}from"./chunk-tf0snzjn.js";import{t3e,Ox}from"./chunk-3h03n3jx.js";function qZr(e){let o=e.trim();return o!==""&&!o.startsWith("/")}var Odi=()=>!1;var Idi=()=>Ox()&&!t3e()&&zt("tengu_quiet_ember",Odi());var YZr={name:"cc-plugin-responsive-mode",description:"Responsive mode: Claude replies to you in a sentence before thinking or using tools, on every prompt",isAvailable:Idi,defaultEnabled:!1};function Ats({text:e,pastedContents:o,isSentByPerson:t,wait:r}){if(!t||r||!qZr(e))return!1;try{return J$i(e,o).length===0&&Dfn(YZr.name)}catch(n){return i(L(n)),!1}}
export{qZr,Odi,Idi,YZr,Ats};
