// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{xi}from"./chunk-s83nsprv.js";import{je}from"./chunk-e54b0xqx.js";import{zI,det}from"./chunk-sgn15vbb.js";import{Re}from"./chunk-zc52keft.js";var t="repl-ask-declined",n=new DOMException(t,"AbortError");function lJi(e){let o=det(e);return o?.reason==="permission_denied"?o:{source:"user",reason:"permission_denied"}}function FWs(e){let o=det(e);return o?.reason==="permission_denied"?zI(t,o):n}function yCn(e){return e.aborted&&xi(e.reason)===t}class r{#e=0;#o=je();subscribe=(e)=>this.#o.subscribe(e);getSnapshot=()=>this.#e>0;hold(){if(this.#e++,this.#e===1)this.#o.emit();let e=!1;return()=>{if(e)return;if(e=!0,this.#e--,this.#e===0)this.#o.emit()}}}var dJi=new Re(()=>new r);
export{lJi,FWs,yCn,dJi};
