// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Bo,yR}from"./chunk-e3hksk7s.js";import{iu}from"./chunk-d3eg5azc.js";import{Kn}from"./chunk-mv82w4aa.js";import{nlt}from"./chunk-h6d1t3v0.js";import{fCr}from"./chunk-e5sesdk3.js";import{ZRt}from"./chunk-5j0p4n77.js";class r{reader=void 0;register(e){this.reader=e}read(){return this.reader?.()??!1}}var o=new r;function eki(e){o.register(e)}function CWt(){let e=yR("allow_plugin_skill_search");if(e==="org_denied"||e==="latched"||e==="unregistered"||e!==null&&Bo("hipaa"))return!1;if(ZRt())return!1;if(nlt())return!0;return iu()&&Kn()&&o.read()}function Fkd(e){if(!fCr.includes(e))return!0;return CWt()}
export{eki,CWt,Fkd};
