// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ve}from"./chunk-e1j9x5ga.js";import{O0a,P0a,I0a,wde,m9o}from"./chunk-8ax2vf3j.js";import{H,y,Nt,j}from"./chunk-h79psxmv.js";j();function iPn(t,i){let{credentials:r,storageV5:a}=Ve(),[e]=y(m9o),o=Nt(e.subscribe,e.getSnapshot),{view:n}=o,[c,C]=y(null),[g,u]=y(!1),[f,p]=y(!1),l=n.phase==="READY"&&!wde(n.message);return H(()=>{if(l)p(!1)},[l,n]),H(()=>{let s=e.retainControl(t,{credentials:r,storageV5:a});return u(!0),s},[e,t,r,a]),{snapshot:g?o:{...o,isOpeningReadOut:!0},isLocked:c===n,isChoiceInDoubt:f&&o.subject!==t.key,choose(s,m){if(c===n)return!1;return C(n),p(!0),e.confirm({entryPoint:i,decision:s,recordVersion:n.record_version,epoch:n.epoch,shown:{presentation:I0a[i],preselection:m},text:{id:O0a,version_id:0,lang:P0a}})},tryAgain:()=>e.tryAgain()}}
export{iPn};
