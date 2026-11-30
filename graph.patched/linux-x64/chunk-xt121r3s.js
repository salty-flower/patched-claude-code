// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Wr,$O}from"./chunk-v3w532z1.js";import{ru}from"./chunk-3h03n3jx.js";import{Vn}from"./chunk-wkjwe08f.js";import{Nat}from"./chunk-bayyxmqg.js";import{sTo}from"./chunk-nk9yj2wy.js";import{RRt}from"./chunk-66zddw3n.js";class r{reader=void 0;register(e){this.reader=e}read(){return this.reader?.()??!1}}var o=new r;function iwi(e){o.register(e)}function Z1t(){let e=$O("allow_plugin_skill_search");if(e==="org_denied"||e==="latched"||e==="unregistered"||e!==null&&Wr("hipaa"))return!1;if(RRt())return!1;if(Nat())return!0;return ru()&&Vn()&&o.read()}function Cwd(e){if(!sTo.includes(e))return!0;return Z1t()}
export{iwi,Z1t,Cwd};
