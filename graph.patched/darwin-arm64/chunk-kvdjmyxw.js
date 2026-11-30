// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ze,Ki}from"./chunk-yp26xq50.js";import{S8,Vre,Wl,rni}from"./chunk-783wfbe6.js";import{h2r}from"./chunk-ta4hymjj.js";import{OE,Oa}from"./chunk-hyy713y0.js";import{DU}from"./chunk-r1ddc27c.js";import{I,j}from"./chunk-h79psxmv.js";j();function _8(s=()=>!0,u=!0){DU(u);let i=OE(),e=I(Date.now()+h2r()),t=Ki(),a=Ze(),{refusedWithin:f,noteRefused:c}=Oa(),{refusedWithin:m,noteRefused:p}=Oa();function d(n=!1,l=!1,R=S8){let r=Date.now()<e.current;if(r)e.current=Date.now();let h=Math.max(i(),e.current),o=r&&(n||a)||rni(t,S8)||Wl(t,h,R);if(o||l||!s()||f()||m(Vre)){if(c(),o||n)p();return!0}return!1}return{refuseInput:d}}
export{_8};
