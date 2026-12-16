// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function r(n){return n}function w(n){return r(n)}function p(n){return r(n)}function he(n){return n==null?void 0:r(n)}function Xi(n){return r(String(n))}function Zye(n){return n==null?void 0:r(String(n))}function $y(...n){return r(n.join(""))}function oMs(n){return r(n.join(","))}function yd(n){return r([...n].sort().join(","))}function kA(n,e){return r(n.join(e??","))}function Cr(n){return r(n)}function Az(n,e){return e?Cr(n):void 0}function oxl(n,e){return n!==void 0&&e.includes(n)&&/^[a-z0-9-]{1,64}$/.test(n)?Cr(n):w("none")}function x$e(n,e){return e?Cr(n):w("custom")}function NXe(n){return x$e(n.agentType,n.source==="built-in"||n.prefixedType?.endsWith(`:${n.agentType}`)===!0)}function rMs(n,e){return e?Cr(n):w("third-party")}
export{w,p,he,Xi,Zye,$y,oMs,yd,kA,Cr,Az,oxl,x$e,NXe,rMs};
