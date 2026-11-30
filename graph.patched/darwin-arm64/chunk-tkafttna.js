// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{FJt}from"./chunk-6jak7ret.js";import{Fe}from"./chunk-515c3dzf.js";var r=FJt("computerUseMcpState",void 0);class gin{#e;constructor(e){this.#e=e}static over(e){return new gin(r(e.getState,e.setState))}get(){return this.#e.get()}update(e){this.#e.set(e)}}class t{owner=void 0;acquire(e){if(this.owner)return()=>{};return this.owner=e,()=>{if(this.owner===e)this.owner=void 0}}}var LNn=new Fe(()=>new t);function _in(e){return LNn.of(e).owner}
export{gin,LNn,_in};
