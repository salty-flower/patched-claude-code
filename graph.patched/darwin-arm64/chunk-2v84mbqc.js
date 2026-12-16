// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{S}from"./chunk-zcwbv349.js";import{Pn}from"./chunk-dewrx3y1.js";var l="tengu_witty_meteor",s=60000,m=300*s,o=7,M=o*24*60*s;function lGo(i,u,d=Date.now()){let t=i==="session"?m:M,r=Date.parse(u??""),n=t-(r-d),e=n/t;if(!(e>=0.01&&e<1&&r>Date.now()))return;if(!S(l,!1))return;if(i==="week"){let c=Math.floor(e*o)+1;return{ratio:e,label:`day ${c} of ${o}`}}let f=n-n%s,a={hideTrailingZeros:!0};return{ratio:e,label:`${Pn(f,a)} of ${Pn(t,a)}`}}
export{lGo};
