// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Yoe}from"./chunk-tece53qa.js";var Lfl=new RegExp(`[\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}${Yoe}\\u2800]|(?!\\u0020)\\p{Zs}`,"u");var t=new RegExp(`${Lfl.source}|\\p{Cs}`,"u"),i=new RegExp(t.source,"gu");function dO(n){return t.test(n)}function I_r(n,e){return n.split(/\r?\n/).some(dO)?`${e} is not shown here because it holds hidden or control characters`:n}function lI(n){return dO(n)?"a path not shown here because it holds hidden or control characters":n}
export{Lfl,dO,I_r,lI};
