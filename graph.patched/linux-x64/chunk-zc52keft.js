// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function IH(t){return{subscribe(e){return t().subscribe(e)},emit(...e){t().emit(...e)},clear(){t().clear()}}}class Re{#i;#e;#t;#s;constructor(t){this.#i=t}peek(t){let e=t.root;return this.#e?.get(e)}of(t){if(t===this.#t&&this.#s!==void 0)return this.#s;let e=t.root,s=this.#e?.get(e);if(s===void 0)s=this.#i(),this.#e??=new WeakMap,this.#e.set(e,s);if(e.livesWithProcess)this.#t=e,this.#s=s;return s}drop(t){let e=t.root;if(this.#e?.delete(e),e===this.#t)this.#t=void 0,this.#s=void 0}}
export{IH,Re};
