// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{V}from"./chunk-bhankhfx.js";import{hE}from"./chunk-rz3gym43.js";import{RO,xO,Oy,It,W1,bn,Ic}from"./chunk-0sar3p2s.js";function q3t(e){return e?`this session holds no gateway credential (${e})`:"this session holds no gateway credential"}function cmt(){return It()||n()}function n(){if(hE()!=="env-quad")return!1;try{return RO()&&W1()}catch{return!1}}function o5n(){return!It()&&n()}function zSn(){let{info:e,storeBearerOnly:t}=_Lr();if(!t||e===void 0)return e;return xO()==="store"?e:void 0}function _Lr(){let e=bn();if(e!==void 0)return{info:e,storeBearerOnly:!1};return o5n()?{info:Ic(),storeBearerOnly:!0}:{info:void 0,storeBearerOnly:!1}}async function Y3t(e){let{info:t,storeBearerOnly:r}=_Lr();if(!r||t===void 0)return t;return await Oy(e)==="store"?t:void 0}function Mv(e){return V()?`This session could not reach Artifacts: ${e}`:`Not authenticated \u2014 run /login (${e})`}
export{q3t,cmt,o5n,zSn,_Lr,Y3t,Mv};
