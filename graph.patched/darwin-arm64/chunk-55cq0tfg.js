// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-fq96j556.js";import{j}from"./chunk-q3r3pmdc.js";class r{#t=new Set;#e=new Map;lastBellAt=0;rowThrowsReported=0;updateLoopsCaught=new Map;claim(t){if(this.#t.has(t))return!1;return this.#t.add(t),!0}has(t){return this.#t.has(t)}claimIfChanged(t,e){if(this.#e.get(t)===e)return!1;return this.#e.set(t,e),!0}}var Nk=new j(()=>new r);function El(){return Nk.of(N().host)}
export{Nk,El};
