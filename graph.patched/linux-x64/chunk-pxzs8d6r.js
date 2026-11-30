// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{GT}from"./chunk-1pzcrk77.js";import{GZ,VKr}from"./chunk-625sh1p3.js";import{Y_e,lTe,A6n}from"./chunk-757mw3zq.js";function i3(n,e,t,r){return u(n,e,t)??c(GZ(e),t,r)}async function fko(n,e,t){return u(n,e,t)??c(await VKr(e),t)}function u(n,e,t){let r=n.trim(),s=r===e?[e]:[r,e];for(let i of s){let o=a(i,t);if(o!==void 0)return o}return}function c({paths:n,vetted:e,linkTextClimbs:t},r,s){if(!e)return{ok:!1,reason:"unvettable_chain"};for(let i of n){let o=a(i,r);if(o!==void 0)return o}if(t&&!s?.allowLinkTextClimbs)return{ok:!1,reason:"link_text_climbs"};return{ok:!0,pathsToCheck:n}}function lN(n,e){return a(n,e)?.reason}function a(n,e){if(GT(n))return{ok:!1,reason:"nt_namespace"};if(Y_e(n,e))return{ok:!1,reason:"untrusted_unc"};if(lTe(n,e))return{ok:!1,reason:"untrusted_automount"};let t=A6n(n,e);if(t!==void 0)return{ok:!1,reason:"suspicious_windows_spelling",spelling:t};return}
export{i3,fko,lN};
