// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{YIs,d$e}from"./chunk-mgzxq3gp.js";function Tn(n,r){let e=Object(n),t={};for(let o of Object.keys(e))d$e(t,o,r(e[o],o,e));return t}function hA(n,r){let e=Object(n),t={};for(let o of Object.keys(e)){let i=e[o];d$e(t,r(i,o,e),i)}return t}function Bn(n,r){let e=Object(n),t={};for(let o of YIs(n)){let i=e[o];if(r(i,o)&&!uAl(o))t[o]=i}return t}function Cs(n,r){return Bn(n,(e,t)=>!r(e,t))}function emc(n,r){return Object.fromEntries(n.map((e,t)=>[e,r[t]]))}function uAl(n){return n==="__proto__"||n==="constructor"||n==="prototype"}
export{Tn,hA,Bn,Cs,emc,uAl};
