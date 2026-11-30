// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ji}from"./chunk-1d3d84pg.js";import{Be}from"./chunk-h5r42mbr.js";import{Fe}from"./chunk-515c3dzf.js";var t="repl-ask-declined",Hes=new DOMException(t,"AbortError");function won(e){return e.aborted&&ji(e.reason)===t}class o{#e=0;#t=Be();subscribe=(e)=>this.#t.subscribe(e);getSnapshot=()=>this.#e>0;hold(){if(this.#e++,this.#e===1)this.#t.emit();let e=!1;return()=>{if(e)return;if(e=!0,this.#e--,this.#e===0)this.#t.emit()}}}var Jai=new Fe(()=>new o);
export{Hes,won,Jai};
