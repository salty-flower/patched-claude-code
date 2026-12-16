// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ja,ou}from"./chunk-mt4e5ppy.js";import{oe,wl}from"./chunk-9vf5ftvd.js";import{$3,Si,$Ie,zq}from"./chunk-59vr3p8v.js";import{p5t,Ib}from"./chunk-zcwbv349.js";import{WEe}from"./chunk-wgxmwav2.js";var o=8*$Ie;function E4(n,r=WEe){if(n.length<=r)return n;let t=a(n),i=ou(ja(n),t);return Ib(`${i}${t}`,r)}function _Vr(n,r){if(n.length<=o)return oe(zq(n,r),r);let t=zq(oe(n,o),r+$Ie);return oe(t,Math.min(r,t.length-$Ie))||$3}function a(n){if(n.length<=2*o)return Si(n);let r=oe(n,o),t=wl(n,o),i=n.length-r.length-t.length,s=p5t(i),e=Si(`${r}${s}${t}`),c=s.slice(s.indexOf("["));if(!e.includes(c))return e;let d=oe(e,e.indexOf(c)-$Ie),l=wl(e,e.length-e.lastIndexOf(c)-c.length-$Ie),g=e.length-s.length-d.length-l.length;return`${d}${p5t(i+g)}${l}`}
export{E4,_Vr};
