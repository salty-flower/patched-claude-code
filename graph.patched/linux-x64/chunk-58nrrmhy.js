// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{mJt}from"./chunk-88hqrw1a.js";import{Fe}from"./chunk-qr777a8f.js";var r=mJt("computerUseMcpState",void 0);class vnn{#e;constructor(e){this.#e=e}static over(e){return new vnn(r(e.getState,e.setState))}get(){return this.#e.get()}update(e){this.#e.set(e)}}class t{owner=void 0;acquire(e){if(this.owner)return()=>{};return this.owner=e,()=>{if(this.owner===e)this.owner=void 0}}}var PMn=new Fe(()=>new t);function J1a(e){return PMn.of(e).owner}
export{vnn,PMn,J1a};
