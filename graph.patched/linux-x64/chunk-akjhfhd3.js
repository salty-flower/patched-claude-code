// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{zS}from"./chunk-7p0wxkb1.js";import{wi,Yle}from"./chunk-5cf72nrv.js";import{Of}from"./chunk-vjpb0kr2.js";import{dSe}from"./chunk-yd9tc9qk.js";import{mn,be,re,y,q}from"./chunk-bg0pb9w3.js";q();var NG=mn(!1);function _h(r,t,e=!0){let{handleInterrupt:n,handleExit:i,exitState:o}=v$s(t,r),s=re(()=>({"app:interrupt":n,"app:exit":i}),[n,i]);return wi(s,{context:"Global",isActive:e}),o}function gJn(r,t=!0){let{handleInterrupt:e,handleExit:n,exitState:i}=v$s(void 0,r);return{entries:re(()=>t?[{action:"app:interrupt",run:e},{action:"app:exit",run:n}]:[],[t,e,n]),exitState:i}}function v$s(r,t){let{exit:e}=zS(),[n,i]=y({pending:!1,keyName:null}),o=re(()=>t??e,[t,e]),s=dSe(),l=Of("app:interrupt","Global","Ctrl-C"),p=Of("app:exit","Global","Ctrl-D"),d=s&&l?l:"Ctrl-C",c=s&&p?p:"Ctrl-D",u=Yle((a)=>i({pending:a,keyName:d}),o),x=Yle((a)=>i({pending:a,keyName:c}),o),C=be(()=>{if(r?.())return;u()},[u,r]),m=be(()=>{x()},[x]);return{handleInterrupt:C,handleExit:m,exitState:n}}
export{NG,_h,gJn,v$s};
