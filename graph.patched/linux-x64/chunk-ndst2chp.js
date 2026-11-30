// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Jqe,Bu,d0o}from"./chunk-n2d926y5.js";var s=58000,r=1e4,O8a=["device_stream_closed","device_announce_refused"];class Tee{#e=void 0;#s=new Set;#n=void 0;#o=Promise.withResolvers();#t=void 0;provide(n){this.#e=n}canAsk(){return this.#e!==void 0}askDesktopApp(n,o=Date.now()){if(this.#e===void 0||!Bu()||!Jqe()||this.#n!==void 0&&o-this.#n<r)return!1;this.#n=o,d0o();let e=Promise.withResolvers();return this.#o=e,this.#t=void 0,this.#e({subtype:"remote_tools_reannounce",worker_epoch:Math.max(1,n??1),deadline_ms:s},void 0,(t)=>{if(e.resolve(),this.#o===e)this.#t=t}),!0}noAnnounce(){return this.#o.promise}noAnnounceAnswer(){return this.#t}askOnce({workerEpoch:n,deadlineMs:o,occasion:e="with_the_wait"}){if(this.#e===void 0||this.#s.has(e))return!1;return this.#s.add(e),this.#e({subtype:"remote_tools_reannounce",worker_epoch:n,deadline_ms:o},AbortSignal.timeout(o)),!0}}
export{O8a,Tee};
