// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_,ds}from"./chunk-6h7haswc.js";import{aIe}from"./chunk-0x0p1dj0.js";var s=/[\x7f-\x9f]/g,o=(e)=>e.replace(s,(n)=>`\\u${n.charCodeAt(0).toString(16).padStart(4,"0")}`),c=/[\x00-\x1f\x7f-\x9f]/g;function e2r(e){return e.replace(c,"")}function nOn(e,{verbose:n}){if(Object.keys(e).length===0)return"";let r=aIe(e);if(r!==null)return r;return Object.entries(e).map(([t,i])=>UYs(t,i,{verbose:n})).join(", ")}function UYs(e,n,{verbose:r}){let t=o(_(n));return`${o(ds(e).slice(1,-1))}: ${t}`}
export{e2r,nOn,UYs};
