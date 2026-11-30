// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Xt}from"./chunk-d5hjpa3k.js";import{z6}from"./chunk-w6586t0j.js";import{_t}from"./chunk-5wansapc.js";import{createHash as h}from"crypto";var e=_t("./contract-t5m0s340.md.embedded.txt");var t=_t("./deck-wx3e6rww.md.embedded.txt");var a="./design-5e501774.md.zst";var o=Xt(a,import.meta.dirname);var c="{{cards}}",p=3,C=e;function x(n){let i=z6(t.trim().split(`
`),(r)=>h("sha256").update(n).update(r).digest("hex")).slice(0,p).join(`
`);return o.replace(c,()=>i)}export{C as CONTRACT_MD,x as dealDesignGuide};
