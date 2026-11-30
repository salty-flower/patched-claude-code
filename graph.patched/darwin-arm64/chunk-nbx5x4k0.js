// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{w5e}from"./chunk-b1veg6gh.js";var Qra=new RegExp(`[\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}${w5e}\\u2800]|(?!\\u0020)\\p{Zs}`,"u");var t=new RegExp(`${Qra.source}|\\p{Cs}`,"u"),i=new RegExp(t.source,"gu");function dA(n){return t.test(n)}function stt(n,e){return n.split(/\r?\n/).some(dA)?`${e} is not shown here because it holds hidden or control characters`:n}function bD(n){return dA(n)?"a path not shown here because it holds hidden or control characters":n}
export{Qra,dA,stt,bD};
