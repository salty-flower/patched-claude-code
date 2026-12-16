// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{D6,QE,Tae}from"./chunk-v1kyay09.js";import{dO}from"./chunk-97je9k7h.js";import{iR}from"./chunk-qzxj00db.js";var Dvr=42000;function Lvr(t){let s=QE(t),o=iR(t),e=o===null?void 0:s!==Tae(t)?o:t,n=D6(s);if(!n&&[t,s,e??t].some(dO))return{trusted:!1,directory:t,...e!==void 0&&{root:e},unsafe_path:!0};return{trusted:n,directory:t,...e!==void 0&&{root:e}}}
export{Dvr,Lvr};
