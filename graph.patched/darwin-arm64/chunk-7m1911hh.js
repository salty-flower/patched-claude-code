// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ho,ux}from"./chunk-n8qepb3w.js";import{of}from"./chunk-p6c67wxy.js";import{Rn}from"./chunk-n9rrw51h.js";import{mTt}from"./chunk-pg39d2k7.js";import{oss}from"./chunk-5jfb5ttq.js";import{Gtt}from"./chunk-hrhty4z8.js";class r{reader=void 0;register(e){this.reader=e}read(){return this.reader?.()??!1}}var o=new r;function P_a(e){o.register(e)}function Hnn(){let e=ux("allow_plugin_skill_search");if(e==="org_denied"||e==="latched"||e==="unregistered"||e!==null&&Ho("hipaa"))return!1;if(Gtt())return!1;if(mTt())return!0;return of()&&Rn()&&o.read()}function $Lc(e){if(!oss.includes(e))return!0;return Hnn()}
export{P_a,Hnn,$Lc};
