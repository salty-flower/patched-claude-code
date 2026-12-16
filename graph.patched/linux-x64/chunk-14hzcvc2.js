// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{xTe}from"./chunk-5w10ndjs.js";import{Br}from"./chunk-b0x2q8tt.js";import{wx,gu}from"./chunk-7cgtp6xd.js";import{TJ,gUe}from"./chunk-6gy0vvcg.js";function xT(t,r){if(!wx(t))throw Error(`Invalid ${r}: contains unsafe characters`);return t}function zdr(t){return wx(t)&&!t.startsWith("-")}function kJa(t){Br().cseShimGate=t}function _g(t){if(!t.startsWith("cse_"))return t;let r=Br().cseShimGate;if(r&&!r())return t;return TJ(t)}function E2n(t){return`remote-${t.slice(-8)}`}function EJa(t){return xTe(gu(t))}function Kdr(t,r){return t.startsWith("cse_")?gu(r):_g(r)}function vJa(t){let r=_g(t);return gUe(r)===r?r:null}
export{xT,zdr,kJa,_g,E2n,EJa,Kdr,vJa};
