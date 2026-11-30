// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{_,Uo}from"./chunk-625sh1p3.js";import{gwe}from"./chunk-42ndaqnr.js";var s=/[\x7f-\x9f]/g,o=(e)=>e.replace(s,(n)=>`\\u${n.charCodeAt(0).toString(16).padStart(4,"0")}`),c=/[\x00-\x1f\x7f-\x9f]/g;function wao(e){return e.replace(c,"")}function ein(e,{verbose:n}){if(Object.keys(e).length===0)return"";let r=gwe(e);if(r!==null)return r;return Object.entries(e).map(([t,i])=>mls(t,i,{verbose:n})).join(", ")}function mls(e,n,{verbose:r}){let t=o(_(n));return`${o(Uo(e).slice(1,-1))}: ${t}`}
export{wao,ein,mls};
