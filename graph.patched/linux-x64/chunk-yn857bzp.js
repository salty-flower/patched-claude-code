// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ke}from"./chunk-3dssw54v.js";import{BLa,jLa,WLa,ade,w3r}from"./chunk-fmrctc1f.js";import{D,y,Nt,W}from"./chunk-xmqx6azt.js";W();function IPn(t,i){let{credentials:r,storageV5:a}=Ke(),[e]=y(w3r),o=Nt(e.subscribe,e.getSnapshot),{view:n}=o,[c,C]=y(null),[g,u]=y(!1),[f,p]=y(!1),l=n.phase==="READY"&&!ade(n.message);return D(()=>{if(l)p(!1)},[l,n]),D(()=>{let s=e.retainControl(t,{credentials:r,storageV5:a});return u(!0),s},[e,t,r,a]),{snapshot:g?o:{...o,isOpeningReadOut:!0},isLocked:c===n,isChoiceInDoubt:f&&o.subject!==t.key,choose(s,m){if(c===n)return!1;return C(n),p(!0),e.confirm({entryPoint:i,decision:s,recordVersion:n.record_version,epoch:n.epoch,shown:{presentation:WLa[i],preselection:m},text:{id:BLa,version_id:0,lang:jLa}})},tryAgain:()=>e.tryAgain()}}
export{IPn};
