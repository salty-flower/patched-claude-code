// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{nre}from"./chunk-rdtzmcha.js";var qml=new RegExp(`[\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}${nre}\\u2800]|(?!\\u0020)\\p{Zs}`,"u");var t=new RegExp(`${qml.source}|\\p{Cs}`,"u"),i=new RegExp(t.source,"gu");function uO(n){return t.test(n)}function Dyr(n,e){return n.split(/\r?\n/).some(uO)?`${e} is not shown here because it holds hidden or control characters`:n}function fI(n){return uO(n)?"a path not shown here because it holds hidden or control characters":n}
export{qml,uO,Dyr,fI};
