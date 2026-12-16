// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{en}from"./chunk-4cxk1dv1.js";import{iz}from"./chunk-xbq2f3fs.js";import{Vt}from"./chunk-mzagynaj.js";import{createHash as h}from"crypto";var e=Vt("./contract-wf4254m9.md.embedded.txt");var t=Vt("./deck-wx3e6rww.md.embedded.txt");var a="./design-d30c0dab.md.zst";var o=en(a,import.meta.dirname);var p="{{cards}}",c=3,x=e;function C(n){let i=iz(t.trim().split(`
`),(r)=>h("sha256").update(n).update(r).digest("hex")).slice(0,c).join(`
`);return o.replace(p,()=>i)}export{x as CONTRACT_MD,C as dealDesignGuide};
