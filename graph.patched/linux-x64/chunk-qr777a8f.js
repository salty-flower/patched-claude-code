// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function NW(e){return{subscribe(t){return e().subscribe(t)},emit(...t){e().emit(...t)},clear(){e().clear()}}}class Fe{#t;#e;constructor(e){this.#t=e}peek(e){let t=e.root;return this.#e?.get(t)}of(e){let t=e.root,o=this.#e?.get(t);if(o!==void 0)return o;let s=this.#t();return this.#e??=new WeakMap,this.#e.set(t,s),s}drop(e){let t=e.root;this.#e?.delete(t)}}
export{NW,Fe};
