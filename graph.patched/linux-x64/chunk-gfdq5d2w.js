// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Qe,qa,Mr}from"./chunk-7p0wxkb1.js";import{Ey,Xle,VTe,oh,_Jn}from"./chunk-bhyz1v7s.js";import{tks}from"./chunk-k6qet6c2.js";import{HM,Sp}from"./chunk-r4ass65h.js";import{vR}from"./chunk-bfncczs5.js";import{I,y,q}from"./chunk-bg0pb9w3.js";q();function Jkt(a=()=>!0,n=!0,f=Xle){vR(n);let c=HM(),e=I(Date.now()+tks()),o=qa(),m=Qe(),{refusedWithin:l,noteRefused:p}=Sp(),{refusedWithin:r,noteRefused:R}=Sp(),[u,d]=y({refusals:0,ms:f}),w=Mr(u.ms,u.refusals);function A(t=!1,E=!1,S=Xle){let i=Date.now()<e.current;if(i)e.current=Date.now();let _=Math.max(c(),e.current),s=i&&(t||m)||_Jn(o,Xle)||oh(o,_,S);if(s||E||!a()||l()||r(VTe)){if(p(),s||t)R();let b=s||t||r(VTe)?VTe:Ey;return d(({refusals:h})=>({refusals:h+1,ms:b})),!0}return!1}return{refuseInput:A,isWaiting:n&&!w}}
export{Jkt};
