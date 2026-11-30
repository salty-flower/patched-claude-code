// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{_}from"./chunk-7f9wwz2z.js";import{qtn,Ytn}from"./chunk-qcs8vczg.js";import{Se,ZCo,Tt,j}from"./chunk-h79psxmv.js";j();function ql(o,{isTyping:s=!1,isEmptyList:r=!1}={}){"use no memo";let d=Se(qtn),i=Se(Ytn),n=ZCo(),e=d?.declared,t=d&&o?{hints:o,chain:d.chain,isTyping:s,isEmptyList:r,renders:i}:null;if(t)e?.byId.set(n,{...t,isMounted:e.byId.get(n)?.isMounted??!1});else e?.byId.delete(n);let a=t&&_([o,s,r]);Tt(()=>{if(!e||!t)return;return e.byId.set(n,{...t,isMounted:!0}),e.changed.emit(),()=>{e.byId.delete(n),e.changed.emit()}},[e,n,a])}
export{ql};
