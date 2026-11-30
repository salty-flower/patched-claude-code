// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,de,O,P,u}from"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";import{t_e,oAl}from"./chunk-e36hh916.js";import{hgi,jor}from"./chunk-zx4pgzx2.js";var n=1,a=64,s="offer",t=p(()=>o().regex(t_e).refine(oAl)),c=p(()=>u({v:O(n),head:t(),branch:o().min(1).max(hgi).refine(jor),ancestors:P(de()).max(a).pipe(P(t()))}));function w0a(e){let r=c().safeParse(e[s]);return r.success?r.data:null}
export{w0a};
