// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function r(n){return n}function S(n){return r(n)}function f(n){return r(n)}function fe(n){return n==null?void 0:r(n)}function fi(n){return r(String(n))}function wRe(n){return n==null?void 0:r(String(n))}function Og(...n){return r(n.join(""))}function c6o(n){return r(n.join(","))}function El(n){return r([...n].sort().join(","))}function Rb(n,e){return r(n.join(e??","))}function so(n){return r(n)}function C1(n,e){return e?so(n):void 0}function pPa(n,e){return n!==void 0&&e.includes(n)&&/^[a-z0-9-]{1,64}$/.test(n)?so(n):S("none")}function bRe(n,e){return e?so(n):S("custom")}function Xwe(n){return bRe(n.agentType,n.source==="built-in")}function u6o(n,e){return e?so(n):S("third-party")}
export{S,f,fe,fi,wRe,Og,c6o,El,Rb,so,C1,pPa,bRe,Xwe,u6o};
