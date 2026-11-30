// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function r(n){return n}function S(n){return r(n)}function f(n){return r(n)}function fe(n){return n==null?void 0:r(n)}function pi(n){return r(String(n))}function HRe(n){return n==null?void 0:r(String(n))}function Mg(...n){return r(n.join(""))}function S3r(n){return r(n.join(","))}function El(n){return r([...n].sort().join(","))}function Ob(n,e){return r(n.join(e??","))}function ir(n){return r(n)}function IB(n,e){return e?ir(n):void 0}function sIa(n,e){return n!==void 0&&e.includes(n)&&/^[a-z0-9-]{1,64}$/.test(n)?ir(n):S("none")}function DRe(n,e){return e?ir(n):S("custom")}function cbe(n){return DRe(n.agentType,n.source==="built-in")}function w3r(n,e){return e?ir(n):S("third-party")}
export{S,f,fe,pi,HRe,Mg,S3r,El,Ob,ir,IB,sIa,DRe,cbe,w3r};
