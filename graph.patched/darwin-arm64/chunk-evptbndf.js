// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Xt}from"./chunk-v0krk5hr.js";import{Q4}from"./chunk-1q2q3c0k.js";import{_t}from"./chunk-xq602sdx.js";import{createHash as h}from"crypto";var e=_t("./contract-t5m0s340.md.embedded.txt");var t=_t("./deck-wx3e6rww.md.embedded.txt");var a="./design-5e501774.md.zst";var o=Xt(a,import.meta.dirname);var c="{{cards}}",p=3,C=e;function x(n){let i=Q4(t.trim().split(`
`),(r)=>h("sha256").update(n).update(r).digest("hex")).slice(0,p).join(`
`);return o.replace(c,()=>i)}export{C as CONTRACT_MD,x as dealDesignGuide};
