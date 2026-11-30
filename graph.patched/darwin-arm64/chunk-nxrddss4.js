// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{mqr,fRe}from"./chunk-8jj2yzyn.js";function Zn(n,r){let e=Object(n),t={};for(let o of Object.keys(e))fRe(t,o,r(e[o],o,e));return t}function Kv(n,r){let e=Object(n),t={};for(let o of Object.keys(e)){let i=e[o];fRe(t,r(i,o,e),i)}return t}function yo(n,r){let e=Object(n),t={};for(let o of mqr(n)){let i=e[o];if(r(i,o)&&!CTa(o))t[o]=i}return t}function js(n,r){return yo(n,(e,t)=>!r(e,t))}function xrd(n,r){return Object.fromEntries(n.map((e,t)=>[e,r[t]]))}function CTa(n){return n==="__proto__"||n==="constructor"||n==="prototype"}
export{Zn,Kv,yo,js,xrd,CTa};
