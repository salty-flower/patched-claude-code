// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{K}from"./chunk-jrabtc4a.js";import{tv}from"./chunk-c0jscq8h.js";import{eI,_D,ab,Ot,C$,gn,Rd}from"./chunk-v1kyay09.js";function cpn(e){return e?`this session holds no gateway credential (${e})`:"this session holds no gateway credential"}function C3e(){return Ot()||n()}function n(){if(tv()!=="env-quad")return!1;try{return eI()&&C$()}catch{return!1}}function Qwo(){return!Ot()&&n()}function kGn(){let{info:e,storeBearerOnly:t}=xps();if(!t||e===void 0)return e;return _D()==="store"?e:void 0}function xps(){let e=gn();if(e!==void 0)return{info:e,storeBearerOnly:!1};return Qwo()?{info:Rd(),storeBearerOnly:!0}:{info:void 0,storeBearerOnly:!1}}async function upn(e){let{info:t,storeBearerOnly:r}=xps();if(!r||t===void 0)return t;return await ab(e)==="store"?t:void 0}function aC(e){return K()?`This session could not reach Artifacts: ${e}`:`Not authenticated \u2014 run /login (${e})`}
export{cpn,C3e,Qwo,kGn,xps,upn,aC};
