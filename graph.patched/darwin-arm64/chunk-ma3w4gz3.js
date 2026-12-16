// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Qe,Ya,Pr}from"./chunk-nqete1ph.js";import{Ty,ide,iTe,ih,rQn}from"./chunk-awx2mmee.js";import{HAs}from"./chunk-k2z23x42.js";import{$P,bp}from"./chunk-547x1a1k.js";import{HR}from"./chunk-nhhfhtmj.js";import{I,y,q}from"./chunk-1h3emvay.js";q();function yAt(a=()=>!0,n=!0,f=ide){HR(n);let c=$P(),e=I(Date.now()+HAs()),o=Ya(),m=Qe(),{refusedWithin:l,noteRefused:p}=bp(),{refusedWithin:r,noteRefused:R}=bp(),[u,d]=y({refusals:0,ms:f}),w=Pr(u.ms,u.refusals);function A(t=!1,E=!1,S=ide){let i=Date.now()<e.current;if(i)e.current=Date.now();let _=Math.max(c(),e.current),s=i&&(t||m)||rQn(o,ide)||ih(o,_,S);if(s||E||!a()||l()||r(iTe)){if(p(),s||t)R();let b=s||t||r(iTe)?iTe:Ty;return d(({refusals:h})=>({refusals:h+1,ms:b})),!0}return!1}return{refuseInput:A,isWaiting:n&&!w}}
export{yAt};
