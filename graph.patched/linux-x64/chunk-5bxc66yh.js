// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,ce,x,P,u}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";import{mbe,jAd}from"./chunk-d8vqmh05.js";import{Qsa,PBr}from"./chunk-70hkf8cv.js";var a=1,s=64,o="offer",t=f(()=>n().regex(mbe).refine(jAd)),c=f(()=>u({v:x(a),head:t(),branch:n().min(1).max(Qsa).refine(PBr),ancestors:P(ce()).max(s).pipe(P(t()))}));function gMl(e){let r=c().safeParse(e[o]);return r.success?r.data:null}
export{gMl};
