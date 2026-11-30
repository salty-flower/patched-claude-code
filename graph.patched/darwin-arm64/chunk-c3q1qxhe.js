// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{GT}from"./chunk-t2dc0fpd.js";import{oee,WVo}from"./chunk-7f9wwz2z.js";import{dye,kTe,p3n}from"./chunk-9aesj5mt.js";function p5(n,e,t,r){return u(n,e,t)??c(oee(e),t,r)}async function yEr(n,e,t){return u(n,e,t)??c(await WVo(e),t)}function u(n,e,t){let r=n.trim(),s=r===e?[e]:[r,e];for(let i of s){let o=a(i,t);if(o!==void 0)return o}return}function c({paths:n,vetted:e,linkTextClimbs:t},r,s){if(!e)return{ok:!1,reason:"unvettable_chain"};for(let i of n){let o=a(i,r);if(o!==void 0)return o}if(t&&!s?.allowLinkTextClimbs)return{ok:!1,reason:"link_text_climbs"};return{ok:!0,pathsToCheck:n}}function cN(n,e){return a(n,e)?.reason}function a(n,e){if(GT(n))return{ok:!1,reason:"nt_namespace"};if(dye(n,e))return{ok:!1,reason:"untrusted_unc"};if(kTe(n,e))return{ok:!1,reason:"untrusted_automount"};let t=p3n(n,e);if(t!==void 0)return{ok:!1,reason:"suspicious_windows_spelling",spelling:t};return}
export{p5,yEr,cN};
