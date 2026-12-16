// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Je}from"./chunk-8z8zk56r.js";import{RMl,xMl,PMl,Xye,BRr}from"./chunk-7e0rrn8t.js";import{D,y,kt,q}from"./chunk-bg0pb9w3.js";q();function h7n(t,i){let{credentials:r,storageV5:a}=Je(),[e]=y(BRr),o=kt(e.subscribe,e.getSnapshot),{view:n}=o,[c,C]=y(null),[g,u]=y(!1),[f,p]=y(!1),l=n.phase==="READY"&&!Xye(n.message);return D(()=>{if(l)p(!1)},[l,n]),D(()=>{let s=e.retainControl(t,{credentials:r,storageV5:a});return u(!0),s},[e,t,r,a]),{snapshot:g?o:{...o,isOpeningReadOut:!0},isLocked:c===n,isChoiceInDoubt:f&&o.subject!==t.key,choose(s,m){if(c===n)return!1;return C(n),p(!0),e.confirm({entryPoint:i,decision:s,recordVersion:n.record_version,epoch:n.epoch,shown:{presentation:PMl[i],preselection:m},text:{id:RMl,version_id:0,lang:xMl}})},tryAgain:()=>e.tryAgain()}}
export{h7n};
