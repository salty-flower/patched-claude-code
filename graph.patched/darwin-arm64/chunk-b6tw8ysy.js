// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var z0e=Object.freeze({bridge:void 0,channel:void 0,holdTerminalOnlyWait(){return()=>{}}});class Wfi{#e=void 0;#n=void 0;#i=new Hos;get bridge(){return this.#e}get channel(){return this.#n}connectBridge(e){this.#e=e,this.#i.connect(()=>e.permission.reportTerminalOnlyAsk())}disconnectBridge(){this.#e=void 0,this.#i.disconnect()}setChannel(e){this.#n=e}holdTerminalOnlyWait(){return this.#i.hold()}}class Hos{#e=void 0;#n=0;#i=void 0;#s=void 0;connect(e){this.#t(),this.#e=e,this.#d()}disconnect(){this.#e=void 0,this.#t()}hold(){this.#n+=1,this.#d();let e=!0;return()=>{if(!e)return;e=!1,this.#n-=1,this.#d()}}#d(){let e=this.#n>0&&this.#e!==void 0;if(e===(this.#i!==void 0)){clearTimeout(this.#s),this.#s=void 0;return}if(this.#s!==void 0)return;let i=setTimeout(()=>{this.#s=void 0;let n=this.#e;if(n!==void 0&&this.#n>0){this.#i??=n();return}this.#t()},e?1000:500);i.unref?.(),this.#s=i}#t(){clearTimeout(this.#s),this.#s=void 0,this.#i?.(),this.#i=void 0}}
export{z0e,Wfi,Hos};
