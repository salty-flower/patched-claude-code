// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{sqo,QCe}from"./chunk-ecg4en3b.js";function Zn(n,r){let e=Object(n),t={};for(let o of Object.keys(e))QCe(t,o,r(e[o],o,e));return t}function Vv(n,r){let e=Object(n),t={};for(let o of Object.keys(e)){let i=e[o];QCe(t,r(i,o,e),i)}return t}function _r(n,r){let e=Object(n),t={};for(let o of sqo(n)){let i=e[o];if(r(i,o)&&!DEa(o))t[o]=i}return t}function js(n,r){return _r(n,(e,t)=>!r(e,t))}function gnd(n,r){return Object.fromEntries(n.map((e,t)=>[e,r[t]]))}function DEa(n){return n==="__proto__"||n==="constructor"||n==="prototype"}
export{Zn,Vv,_r,js,gnd,DEa};
