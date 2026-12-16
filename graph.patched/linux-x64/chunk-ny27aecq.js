// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{FXr,MOa}from"./chunk-6aay6aav.js";import{L}from"./chunk-dw4qt6hy.js";import{zt}from"./chunk-v1kyay09.js";import{i}from"./chunk-j9mjsar2.js";import{_at,lw}from"./chunk-rj7j1d01.js";function vFr(e){let o=e.trim();return o!==""&&!o.startsWith("/")}var zea=()=>!1;var Kea=()=>lw()&&!_at()&&zt("tengu_quiet_ember",zea());var TFr={name:"cc-plugin-responsive-mode",displayName:"Responsive mode",summary:"A short reply before Claude works",category:"model-input",description:"Responsive mode: Claude replies to you in a sentence before thinking or using tools, on every prompt",isAvailable:Kea,defaultEnabled:!1};function f2s({text:e,pastedContents:o,isSentByPerson:r,wait:t}){if(!r||t||!vFr(e))return!1;try{return MOa(e,o).length===0&&FXr(TFr.name)}catch(n){return i(L(n)),!1}}
export{vFr,zea,Kea,TFr,f2s};
