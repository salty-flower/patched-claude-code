// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_,ds}from"./chunk-nr4akrds.js";import{SIe}from"./chunk-6wy1rb4n.js";var s=/[\x7f-\x9f]/g,o=(e)=>e.replace(s,(n)=>`\\u${n.charCodeAt(0).toString(16).padStart(4,"0")}`),c=/[\x00-\x1f\x7f-\x9f]/g;function Y6r(e){return e.replace(c,"")}function NOn(e,{verbose:n}){if(Object.keys(e).length===0)return"";let r=SIe(e);if(r!==null)return r;return Object.entries(e).map(([t,i])=>A8s(t,i,{verbose:n})).join(", ")}function A8s(e,n,{verbose:r}){let t=o(_(n));return`${o(ds(e).slice(1,-1))}: ${t}`}
export{Y6r,NOn,A8s};
