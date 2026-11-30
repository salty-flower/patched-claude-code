// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{_,Ur}from"./chunk-7f9wwz2z.js";import{Owe}from"./chunk-namydd0b.js";var s=/[\x7f-\x9f]/g,o=(e)=>e.replace(s,(n)=>`\\u${n.charCodeAt(0).toString(16).padStart(4,"0")}`),c=/[\x00-\x1f\x7f-\x9f]/g;function Clr(e){return e.replace(c,"")}function Cin(e,{verbose:n}){if(Object.keys(e).length===0)return"";let r=Owe(e);if(r!==null)return r;return Object.entries(e).map(([t,i])=>Dds(t,i,{verbose:n})).join(", ")}function Dds(e,n,{verbose:r}){let t=o(_(n));return`${o(Ur(e).slice(1,-1))}: ${t}`}
export{Clr,Cin,Dds};
