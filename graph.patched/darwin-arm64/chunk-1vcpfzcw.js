// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{WCe}from"./chunk-pasar74v.js";import{Br}from"./chunk-cz64z2yr.js";import{AH,yu}from"./chunk-4dsexsyv.js";import{IJ,O$e}from"./chunk-a5xhysar.js";function OC(t,r){if(!AH(t))throw Error(`Invalid ${r}: contains unsafe characters`);return t}function Pur(t){return AH(t)&&!t.startsWith("-")}function Vel(t){Br().cseShimGate=t}function wg(t){if(!t.startsWith("cse_"))return t;let r=Br().cseShimGate;if(r&&!r())return t;return IJ(t)}function Rzn(t){return`remote-${t.slice(-8)}`}function Kel(t){return WCe(yu(t))}function Lur(t,r){return t.startsWith("cse_")?yu(r):wg(r)}function qel(t){let r=wg(t);return O$e(r)===r?r:null}
export{OC,Pur,Vel,wg,Rzn,Kel,Lur,qel};
