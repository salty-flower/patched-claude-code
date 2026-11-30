// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Wi}from"./chunk-0fmw46b9.js";import{Be}from"./chunk-qapb48jn.js";import{Fe}from"./chunk-qr777a8f.js";var t="repl-ask-declined",IZo=new DOMException(t,"AbortError");function Znn(e){return e.aborted&&Wi(e.reason)===t}class o{#e=0;#t=Be();subscribe=(e)=>this.#t.subscribe(e);getSnapshot=()=>this.#e>0;hold(){if(this.#e++,this.#e===1)this.#t.emit();let e=!1;return()=>{if(e)return;if(e=!0,this.#e--,this.#e===0)this.#t.emit()}}}var eai=new Fe(()=>new o);
export{IZo,Znn,eai};
