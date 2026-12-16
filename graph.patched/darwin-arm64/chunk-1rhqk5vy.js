// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{CQr,SLa}from"./chunk-d85ph3sv.js";import{M}from"./chunk-gxs6n6hw.js";import{zt}from"./chunk-zcwbv349.js";import{i}from"./chunk-9yd6jbks.js";import{Rat,uw}from"./chunk-p6c67wxy.js";function B1r(e){let o=e.trim();return o!==""&&!o.startsWith("/")}var eoa=()=>!1;var toa=()=>uw()&&!Rat()&&zt("tengu_quiet_ember",eoa());var W1r={name:"cc-plugin-responsive-mode",displayName:"Responsive mode",summary:"A short reply before Claude works",category:"model-input",description:"Responsive mode: Claude replies to you in a sentence before thinking or using tools, on every prompt",isAvailable:toa,defaultEnabled:!1};function Fzs({text:e,pastedContents:o,isSentByPerson:r,wait:t}){if(!r||t||!B1r(e))return!1;try{return SLa(e,o).length===0&&CQr(W1r.name)}catch(n){return i(M(n)),!1}}
export{B1r,eoa,toa,W1r,Fzs};
