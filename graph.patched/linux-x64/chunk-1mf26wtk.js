// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ybn}from"./chunk-ym37c03n.js";import{Re}from"./chunk-zc52keft.js";var o=ybn("computerUseMcpState",void 0);class ZAn{#e;constructor(e){this.#e=e}static over(e){return new ZAn(o(e.getState,e.setState))}get(){return this.#e.get()}update(e){this.#e.set(e)}}class t{owner=void 0;acquire(e){if(this.owner)return()=>{};return this.owner=e,()=>{if(this.owner===e)this.owner=void 0}}}var aZn=new Re(()=>new t);function qLr(e){return aZn.of(e).owner}
export{ZAn,aZn,qLr};
