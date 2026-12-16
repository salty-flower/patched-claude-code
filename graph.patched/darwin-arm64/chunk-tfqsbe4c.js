// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{randomInt as r}from"crypto";var i=67108859;class O9e{#t=[];#e=new Map;#s=[];#a=0;#i="";#r=1;get size(){return this.#t.length}has(t){return this.#n(t)!==void 0}get(t){return this.#n(t)?.[1]}set(t,e){let n=this.#n(t);if(n){n[1]=e;return}let s=this.#h(t);this.#s.push(this.#e.get(s)),this.#e.set(s,this.#t.push([t,e])-1)}forEach(t){this.#t.forEach(([e,n])=>t(n,e))}[Symbol.iterator](){return this.#t.values()}#n(t){if(this.#t.length===0)return;let e=this.#e.get(this.#h(t));while(e!==void 0&&this.#t[e][0]!==t)e=this.#s[e];return e===void 0?void 0:this.#t[e]}#h(t){if(t!==this.#i){let e=this.#a||=r(2,i),n=1;for(let s=0;s<t.length;s++)n=n*e+t.charCodeAt(s),n-=Math.floor(n/i)*i;this.#i=t,this.#r=n}return this.#r}}
export{O9e};
