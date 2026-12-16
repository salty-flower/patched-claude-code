// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ul}from"./chunk-x9aty54y.js";import{u7e,Z0t}from"./chunk-tv2xjaa4.js";import{b}from"./chunk-rrfbwyvc.js";function c_(r){if(!b(r))return!1;let e=Object.getPrototypeOf(r);return e===null||e===Object.prototype||!Ul(e)&&Object.getPrototypeOf(e)===null}function p(r,e,t){if(typeof r!=="object"||!r||e.has(r))return t;if(Ul(r))return t;let o=(t?.depth??0)+1;if(o>u7e)throw RangeError(Z0t);e.add(r);let n=Array.isArray(r);return n||c_(r)?{node:r,keys:n?[]:Object.keys(r),at:0,depth:o,below:t}:t}function Bml(r,e){let t=p(r,e,void 0);while(t!==void 0){let{node:o,keys:n,at:f}=t,i=Array.isArray(o);if(f<(i?o:n).length)t.at=f+1,t=p(i?o[f]:o[n[f]??""],e,t);else Object.freeze(o),t=t.below}}function Tve(r){return Bml(r,new Set),r}var UCs=/^\^?(?:\((?:\?:)?)?\^?\w+\$?(?:\|\^?\w+\$?)*\)?\$?$/;
export{c_,Bml,Tve,UCs};
