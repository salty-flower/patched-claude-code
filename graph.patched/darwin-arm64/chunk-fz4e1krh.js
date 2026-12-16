// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
class Hwt extends RegExp{#e;constructor(e,r){super("");this.#e={source:e,flags:r}}static partsOf(e){return#e in e?e.#e:void 0}get source(){return this.#e.source}get flags(){return this.#e.flags}}function hwn(){let{parse:e}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-1mbc3a3h.js");return{parse:(r,t)=>e(r,{...t,buildRegExp:(s,n)=>new Hwt(s,n)})}}
export{Hwt,hwn};
