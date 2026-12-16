// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{qS}from"./chunk-nqete1ph.js";import{ki,sde}from"./chunk-p2ta31wy.js";import{If}from"./chunk-nywr6n9v.js";import{wSe}from"./chunk-8z53hfnz.js";import{hn,be,re,y,q}from"./chunk-1h3emvay.js";q();var j2=hn(!1);function wh(r,t,e=!0){let{handleInterrupt:n,handleExit:i,exitState:o}=Z$s(t,r),s=re(()=>({"app:interrupt":n,"app:exit":i}),[n,i]);return ki(s,{context:"Global",isActive:e}),o}function oQn(r,t=!0){let{handleInterrupt:e,handleExit:n,exitState:i}=Z$s(void 0,r);return{entries:re(()=>t?[{action:"app:interrupt",run:e},{action:"app:exit",run:n}]:[],[t,e,n]),exitState:i}}function Z$s(r,t){let{exit:e}=qS(),[n,i]=y({pending:!1,keyName:null}),o=re(()=>t??e,[t,e]),s=wSe(),l=If("app:interrupt","Global","Ctrl-C"),p=If("app:exit","Global","Ctrl-D"),d=s&&l?l:"Ctrl-C",c=s&&p?p:"Ctrl-D",u=sde((a)=>i({pending:a,keyName:d}),o),x=sde((a)=>i({pending:a,keyName:c}),o),C=be(()=>{if(r?.())return;u()},[u,r]),m=be(()=>{x()},[x]);return{handleInterrupt:C,handleExit:m,exitState:n}}
export{j2,wh,oQn,Z$s};
