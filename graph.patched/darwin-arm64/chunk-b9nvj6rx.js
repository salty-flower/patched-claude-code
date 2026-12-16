// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Oi}from"./chunk-tkeefkfe.js";import{We}from"./chunk-9wjmp5tb.js";import{qI,ket}from"./chunk-8z456yd7.js";import{Re}from"./chunk-3tyvygsn.js";var t="repl-ask-declined",n=new DOMException(t,"AbortError");function QQi(e){let o=ket(e);return o?.reason==="permission_denied"?o:{source:"user",reason:"permission_denied"}}function fGs(e){let o=ket(e);return o?.reason==="permission_denied"?qI(t,o):n}function qvn(e){return e.aborted&&Oi(e.reason)===t}class r{#e=0;#o=We();subscribe=(e)=>this.#o.subscribe(e);getSnapshot=()=>this.#e>0;hold(){if(this.#e++,this.#e===1)this.#o.emit();let e=!1;return()=>{if(e)return;if(e=!0,this.#e--,this.#e===0)this.#o.emit()}}}var ZQi=new Re(()=>new r);
export{QQi,fGs,qvn,ZQi};
