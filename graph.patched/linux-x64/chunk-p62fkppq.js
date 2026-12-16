// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{TOs,X$e}from"./chunk-2ehyrm99.js";function An(n,r){let e=Object(n),t={};for(let o of Object.keys(e))X$e(t,o,r(e[o],o,e));return t}function pE(n,r){let e=Object(n),t={};for(let o of Object.keys(e)){let i=e[o];X$e(t,r(i,o,e),i)}return t}function Bn(n,r){let e=Object(n),t={};for(let o of TOs(n)){let i=e[o];if(r(i,o)&&!Kwl(o))t[o]=i}return t}function vs(n,r){return Bn(n,(e,t)=>!r(e,t))}function luc(n,r){return Object.fromEntries(n.map((e,t)=>[e,r[t]]))}function Kwl(n){return n==="__proto__"||n==="constructor"||n==="prototype"}
export{An,pE,Bn,vs,luc,Kwl};
