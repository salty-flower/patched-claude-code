// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_,ee}from"./chunk-6h7haswc.js";var kFn=0,nts=1,$Xo=262144,n=5,UXo=1048576,xxt=1e4;function BXo(r){let e=typeof r==="string"?Buffer.from(r,"utf8"):r,t=Buffer.allocUnsafe(n+e.length);return t.writeUInt32BE(e.length,0),t.writeUInt8(kFn,4),e.copy(t,n),t}function Fte(r){let e=Buffer.from(_(r),"utf8"),t=Buffer.allocUnsafe(n+e.length);return t.writeUInt32BE(e.length,0),t.writeUInt8(nts,4),e.copy(t,n),t}function ots(r,e){let t=Buffer.alloc(0),o=!1;return(l)=>{if(o)return;t=t.length===0?l:Buffer.concat([t,l]);while(t.length>=n){let f=t.readUInt32BE(0);if(f>UXo){o=!0,e(`frame too large (${f} > ${UXo})`);return}let u=n+f;if(t.length<u)return;let i=t.readUInt8(4),s=t.subarray(n,u);if(t=t.subarray(u),i===kFn)r({kind:kFn,payload:Buffer.from(s)});else if(i===nts){let c;try{c=ee(s.toString("utf8"))}catch{o=!0,e("bad ctrl json");return}r({kind:nts,ctrl:c})}else{o=!0,e(`unknown frame kind ${i}`);return}}}}
export{kFn,nts,$Xo,UXo,xxt,BXo,Fte,ots};
