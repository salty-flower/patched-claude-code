// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ul}from"./chunk-xe53ca2k.js";import{AYe,C0t}from"./chunk-xkc9fr7b.js";import{b}from"./chunk-qyjf3j8y.js";function f_(r){if(!b(r))return!1;let e=Object.getPrototypeOf(r);return e===null||e===Object.prototype||!Ul(e)&&Object.getPrototypeOf(e)===null}function p(r,e,t){if(typeof r!=="object"||!r||e.has(r))return t;if(Ul(r))return t;let o=(t?.depth??0)+1;if(o>AYe)throw RangeError(C0t);e.add(r);let n=Array.isArray(r);return n||f_(r)?{node:r,keys:n?[]:Object.keys(r),at:0,depth:o,below:t}:t}function m_l(r,e){let t=p(r,e,void 0);while(t!==void 0){let{node:o,keys:n,at:f}=t,i=Array.isArray(o);if(f<(i?o:n).length)t.at=f+1,t=p(i?o[f]:o[n[f]??""],e,t);else Object.freeze(o),t=t.below}}function $Ee(r){return m_l(r,new Set),r}var hHs=/^\^?(?:\((?:\?:)?)?\^?\w+\$?(?:\|\^?\w+\$?)*\)?\$?$/;
export{f_,m_l,$Ee,hHs};
