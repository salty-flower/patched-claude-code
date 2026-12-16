// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Je}from"./chunk-xbx3gjm4.js";import{eDl,tDl,nDl,aSe,exr}from"./chunk-bp9akd2r.js";import{L,y,kt,q}from"./chunk-1h3emvay.js";q();function oXn(t,i){let{credentials:r,storageV5:a}=Je(),[e]=y(exr),o=kt(e.subscribe,e.getSnapshot),{view:n}=o,[c,C]=y(null),[g,u]=y(!1),[f,p]=y(!1),l=n.phase==="READY"&&!aSe(n.message);return L(()=>{if(l)p(!1)},[l,n]),L(()=>{let s=e.retainControl(t,{credentials:r,storageV5:a});return u(!0),s},[e,t,r,a]),{snapshot:g?o:{...o,isOpeningReadOut:!0},isLocked:c===n,isChoiceInDoubt:f&&o.subject!==t.key,choose(s,m){if(c===n)return!1;return C(n),p(!0),e.confirm({entryPoint:i,decision:s,recordVersion:n.record_version,epoch:n.epoch,shown:{presentation:nDl[i],preselection:m},text:{id:eDl,version_id:0,lang:tDl}})},tryAgain:()=>e.tryAgain()}}
export{oXn};
