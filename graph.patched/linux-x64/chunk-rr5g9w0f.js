// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ja,nu}from"./chunk-kd1t12ra.js";import{oe,Sl}from"./chunk-s91452mx.js";import{xq,_i,CIe,H5}from"./chunk-4xg7wryp.js";import{N5t,Pb}from"./chunk-v1kyay09.js";import{Rve}from"./chunk-gxv3051v.js";var o=8*CIe;function p4(n,r=Rve){if(n.length<=r)return n;let t=a(n),i=nu(ja(n),t);return Pb(`${i}${t}`,r)}function gzr(n,r){if(n.length<=o)return oe(H5(n,r),r);let t=H5(oe(n,o),r+CIe);return oe(t,Math.min(r,t.length-CIe))||xq}function a(n){if(n.length<=2*o)return _i(n);let r=oe(n,o),t=Sl(n,o),i=n.length-r.length-t.length,s=N5t(i),e=_i(`${r}${s}${t}`),c=s.slice(s.indexOf("["));if(!e.includes(c))return e;let d=oe(e,e.indexOf(c)-CIe),l=Sl(e,e.length-e.lastIndexOf(c)-c.length-CIe),g=e.length-s.length-d.length-l.length;return`${d}${N5t(i+g)}${l}`}
export{p4,gzr};
