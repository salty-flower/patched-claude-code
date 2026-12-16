// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Akn}from"./chunk-yc07krj7.js";import{Re}from"./chunk-3tyvygsn.js";var o=Akn("computerUseMcpState",void 0);class ROn{#e;constructor(e){this.#e=e}static over(e){return new ROn(o(e.getState,e.setState))}get(){return this.#e.get()}update(e){this.#e.set(e)}}class t{owner=void 0;acquire(e){if(this.owner)return()=>{};return this.owner=e,()=>{if(this.owner===e)this.owner=void 0}}}var Xro=new Re(()=>new t);function QCt(e){return Xro.of(e).owner}
export{ROn,Xro,QCt};
