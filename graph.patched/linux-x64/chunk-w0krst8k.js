// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{TO}from"./chunk-a47n0g33.js";import{xle,tkn}from"./chunk-6h7haswc.js";import{URe,iHe,Wyo}from"./chunk-d9z52m8x.js";function PQ(n,e,t,r){return u(n,e,t)??c(xle(e),t,r)}async function qss(n,e,t){return u(n,e,t)??c(await tkn(e),t)}function u(n,e,t){let r=n.trim(),s=r===e?[e]:[r,e];for(let i of s){let o=a(i,t);if(o!==void 0)return o}return}function c({paths:n,vetted:e,linkTextClimbs:t},r,s){if(!e)return{ok:!1,reason:"unvettable_chain"};for(let i of n){let o=a(i,r);if(o!==void 0)return o}if(t&&!s?.allowLinkTextClimbs)return{ok:!1,reason:"link_text_climbs"};return{ok:!0,pathsToCheck:n}}function h1(n,e){return a(n,e)?.reason}function a(n,e){if(TO(n))return{ok:!1,reason:"nt_namespace"};if(URe(n,e))return{ok:!1,reason:"untrusted_unc"};if(iHe(n,e))return{ok:!1,reason:"untrusted_automount"};let t=Wyo(n,e);if(t!==void 0)return{ok:!1,reason:"suspicious_windows_spelling",spelling:t};return}
export{PQ,qss,h1};
