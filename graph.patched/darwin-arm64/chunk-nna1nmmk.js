// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{spn,F1i}from"./chunk-ab52f8db.js";import{D}from"./chunk-kn4g4q73.js";import{zt}from"./chunk-0sar3p2s.js";import{i}from"./chunk-8k72f2yb.js";import{h5e,Dx}from"./chunk-d3eg5azc.js";function ntr(e){let o=e.trim();return o!==""&&!o.startsWith("/")}var iui=()=>!1;var aui=()=>Dx()&&!h5e()&&zt("tengu_quiet_ember",iui());var otr={name:"cc-plugin-responsive-mode",description:"Responsive mode: Claude replies to you in a sentence before thinking or using tools, on every prompt",isAvailable:aui,defaultEnabled:!1};function jns({text:e,pastedContents:o,isSentByPerson:t,wait:r}){if(!t||r||!ntr(e))return!1;try{return F1i(e,o).length===0&&spn(otr.name)}catch(n){return i(D(n)),!1}}
export{ntr,iui,aui,otr,jns};
