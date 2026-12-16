// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{V}from"./chunk-fq96j556.js";import{nE}from"./chunk-6hrapgp6.js";import{rI,wL,lb,Ot,O1,gn,Ed}from"./chunk-zcwbv349.js";function nmn(e){return e?`this session holds no gateway credential (${e})`:"this session holds no gateway credential"}function z9e(){return Ot()||n()}function n(){if(nE()!=="env-quad")return!1;try{return rI()&&O1()}catch{return!1}}function fko(){return!Ot()&&n()}function AGn(){let{info:e,storeBearerOnly:t}=Ehs();if(!t||e===void 0)return e;return wL()==="store"?e:void 0}function Ehs(){let e=gn();if(e!==void 0)return{info:e,storeBearerOnly:!1};return fko()?{info:Ed(),storeBearerOnly:!0}:{info:void 0,storeBearerOnly:!1}}async function omn(e){let{info:t,storeBearerOnly:r}=Ehs();if(!r||t===void 0)return t;return await lb(e)==="store"?t:void 0}function cv(e){return V()?`This session could not reach Artifacts: ${e}`:`Not authenticated \u2014 run /login (${e})`}
export{nmn,z9e,fko,AGn,Ehs,omn,cv};
