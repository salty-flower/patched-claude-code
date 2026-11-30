// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,de,P,O,u}from"./chunk-j7rrrdnv.js";import{p}from"./chunk-qrtx2q6a.js";import{Bge,rTl}from"./chunk-vfvqvh96.js";import{Dmi,Kno}from"./chunk-8hgqy95h.js";var a=1,s=64,o="offer",e=p(()=>r().regex(Bge).refine(rTl)),c=p(()=>u({v:P(a),head:e(),branch:r().min(1).max(Dmi).refine(Kno),ancestors:O(de()).max(s).pipe(O(e()))}));function ELa(n){let t=c().safeParse(n[o]);return t.success?t.data:null}
export{ELa};
