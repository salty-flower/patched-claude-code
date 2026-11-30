// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{_,Z}from"./chunk-625sh1p3.js";var Opn=0,WEo=1,JAr=262144,n=5,QAr=1048576,lut=1e4;function ZAr(r){let e=typeof r==="string"?Buffer.from(r,"utf8"):r,t=Buffer.allocUnsafe(n+e.length);return t.writeUInt32BE(e.length,0),t.writeUInt8(Opn,4),e.copy(t,n),t}function t9(r){let e=Buffer.from(_(r),"utf8"),t=Buffer.allocUnsafe(n+e.length);return t.writeUInt32BE(e.length,0),t.writeUInt8(WEo,4),e.copy(t,n),t}function GEo(r,e){let t=Buffer.alloc(0),o=!1;return(l)=>{if(o)return;t=t.length===0?l:Buffer.concat([t,l]);while(t.length>=n){let f=t.readUInt32BE(0);if(f>QAr){o=!0,e(`frame too large (${f} > ${QAr})`);return}let u=n+f;if(t.length<u)return;let i=t.readUInt8(4),s=t.subarray(n,u);if(t=t.subarray(u),i===Opn)r({kind:Opn,payload:Buffer.from(s)});else if(i===WEo){let c;try{c=Z(s.toString("utf8"))}catch{o=!0,e("bad ctrl json");return}r({kind:WEo,ctrl:c})}else{o=!0,e(`unknown frame kind ${i}`);return}}}}
export{Opn,WEo,JAr,QAr,lut,ZAr,t9,GEo};
