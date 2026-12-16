// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ro,aP}from"./chunk-crkfqaak.js";import{tf}from"./chunk-rj7j1d01.js";import{Rn}from"./chunk-n4mqz0z6.js";import{LTt}from"./chunk-tbbnrg30.js";import{nos}from"./chunk-mxr7stqc.js";import{Stt}from"./chunk-wgd6tcp1.js";class r{reader=void 0;register(e){this.reader=e}read(){return this.reader?.()??!1}}var o=new r;function jfa(e){o.register(e)}function Dtn(){let e=aP("allow_plugin_skill_search");if(e==="org_denied"||e==="latched"||e==="unregistered"||e!==null&&Ro("hipaa"))return!1;if(Stt())return!1;if(LTt())return!0;return tf()&&Rn()&&o.read()}function pOc(e){if(!nos.includes(e))return!0;return Dtn()}
export{jfa,Dtn,pOc};
