// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{K}from"./chunk-kpsx6rkm.js";import{mE}from"./chunk-kk123e34.js";import{AP,CP,Ry,It,NB,bn,xc}from"./chunk-6bm6jz2w.js";function S5t(e){return e?`this session holds no gateway credential (${e})`:"this session holds no gateway credential"}function zpt(){return It()||n()}function n(){if(mE()!=="env-quad")return!1;try{return AP()&&NB()}catch{return!1}}function g5n(){return!It()&&n()}function gSn(){let{info:e,storeBearerOnly:t}=cLo();if(!t||e===void 0)return e;return CP()==="store"?e:void 0}function cLo(){let e=bn();if(e!==void 0)return{info:e,storeBearerOnly:!1};return g5n()?{info:xc(),storeBearerOnly:!0}:{info:void 0,storeBearerOnly:!1}}async function w5t(e){let{info:t,storeBearerOnly:r}=cLo();if(!r||t===void 0)return t;return await Ry(e)==="store"?t:void 0}function Iv(e){return K()?`This session could not reach Artifacts: ${e}`:`Not authenticated \u2014 run /login (${e})`}
export{S5t,zpt,g5n,gSn,cLo,w5t,Iv};
