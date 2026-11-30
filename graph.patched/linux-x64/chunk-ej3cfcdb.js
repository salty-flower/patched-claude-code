// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{a3e}from"./chunk-ahbn20h1.js";var dra=new RegExp(`[\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}${a3e}\\u2800]|(?!\\u0020)\\p{Zs}`,"u");var t=new RegExp(`${dra.source}|\\p{Cs}`,"u"),i=new RegExp(t.source,"gu");function aC(n){return t.test(n)}function Get(n,e){return n.split(/\r?\n/).some(aC)?`${e} is not shown here because it holds hidden or control characters`:n}function wL(n){return aC(n)?"a path not shown here because it holds hidden or control characters":n}
export{dra,aC,Get,wL};
