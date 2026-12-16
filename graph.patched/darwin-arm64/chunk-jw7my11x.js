// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{HO}from"./chunk-gjwxd6ta.js";import{$le,Pkn}from"./chunk-nr4akrds.js";import{ZRe,w0e,YSo}from"./chunk-h7wxhhz9.js";function FQ(n,e,t,r){return u(n,e,t)??c($le(e),t,r)}async function Ras(n,e,t){return u(n,e,t)??c(await Pkn(e),t)}function u(n,e,t){let r=n.trim(),s=r===e?[e]:[r,e];for(let i of s){let o=a(i,t);if(o!==void 0)return o}return}function c({paths:n,vetted:e,linkTextClimbs:t},r,s){if(!e)return{ok:!1,reason:"unvettable_chain"};for(let i of n){let o=a(i,r);if(o!==void 0)return o}if(t&&!s?.allowLinkTextClimbs)return{ok:!1,reason:"link_text_climbs"};return{ok:!0,pathsToCheck:n}}function bB(n,e){return a(n,e)?.reason}function a(n,e){if(HO(n))return{ok:!1,reason:"nt_namespace"};if(ZRe(n,e))return{ok:!1,reason:"untrusted_unc"};if(w0e(n,e))return{ok:!1,reason:"untrusted_automount"};let t=YSo(n,e);if(t!==void 0)return{ok:!1,reason:"suspicious_windows_spelling",spelling:t};return}
export{FQ,Ras,bB};
