// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{en}from"./chunk-hdqhk1k5.js";import{eK}from"./chunk-2hjj1h85.js";import{Vt}from"./chunk-2h8j9ypx.js";import{createHash as h}from"crypto";var e=Vt("./contract-wf4254m9.md.embedded.txt");var t=Vt("./deck-wx3e6rww.md.embedded.txt");var a="./design-d30c0dab.md.zst";var o=en(a,import.meta.dirname);var p="{{cards}}",c=3,x=e;function C(n){let i=eK(t.trim().split(`
`),(r)=>h("sha256").update(n).update(r).digest("hex")).slice(0,c).join(`
`);return o.replace(p,()=>i)}export{x as CONTRACT_MD,C as dealDesignGuide};
