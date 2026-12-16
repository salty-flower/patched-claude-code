// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,ce,H,x,u}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{Cbe,xHd}from"./chunk-zn6jgby8.js";import{$aa,UBr}from"./chunk-f2gncy5p.js";var a=1,s=64,o="offer",t=f(()=>n().regex(Cbe).refine(xHd)),c=f(()=>u({v:H(a),head:t(),branch:n().min(1).max($aa).refine(UBr),ancestors:x(ce()).max(s).pipe(x(t()))}));function DMl(e){let r=c().safeParse(e[o]);return r.success?r.data:null}
export{DMl};
