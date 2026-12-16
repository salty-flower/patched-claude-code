// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function r(n){return n}function w(n){return r(n)}function p(n){return r(n)}function me(n){return n==null?void 0:r(n)}function Yi(n){return r(String(n))}function jye(n){return n==null?void 0:r(String(n))}function Hy(...n){return r(n.join(""))}function CMs(n){return r(n.join(","))}function _d(n){return r([...n].sort().join(","))}function bE(n,e){return r(n.join(e??","))}function Tr(n){return r(n)}function _K(n,e){return e?Tr(n):void 0}function OCl(n,e){return n!==void 0&&e.includes(n)&&/^[a-z0-9-]{1,64}$/.test(n)?Tr(n):w("none")}function hUe(n,e){return e?Tr(n):w("custom")}function vXe(n){return hUe(n.agentType,n.source==="built-in"||n.prefixedType?.endsWith(`:${n.agentType}`)===!0)}function RMs(n,e){return e?Tr(n):w("third-party")}
export{w,p,me,Yi,jye,Hy,CMs,_d,bE,Tr,_K,OCl,hUe,vXe,RMs};
