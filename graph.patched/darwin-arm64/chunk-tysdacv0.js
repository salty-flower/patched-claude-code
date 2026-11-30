// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{_,Z}from"./chunk-7f9wwz2z.js";var omn=0,Xvr=1,WAo=262144,n=5,jAo=1048576,Aut=1e4;function GAo(r){let e=typeof r==="string"?Buffer.from(r,"utf8"):r,t=Buffer.allocUnsafe(n+e.length);return t.writeUInt32BE(e.length,0),t.writeUInt8(omn,4),e.copy(t,n),t}function uY(r){let e=Buffer.from(_(r),"utf8"),t=Buffer.allocUnsafe(n+e.length);return t.writeUInt32BE(e.length,0),t.writeUInt8(Xvr,4),e.copy(t,n),t}function Jvr(r,e){let t=Buffer.alloc(0),o=!1;return(l)=>{if(o)return;t=t.length===0?l:Buffer.concat([t,l]);while(t.length>=n){let f=t.readUInt32BE(0);if(f>jAo){o=!0,e(`frame too large (${f} > ${jAo})`);return}let u=n+f;if(t.length<u)return;let i=t.readUInt8(4),s=t.subarray(n,u);if(t=t.subarray(u),i===omn)r({kind:omn,payload:Buffer.from(s)});else if(i===Xvr){let c;try{c=Z(s.toString("utf8"))}catch{o=!0,e("bad ctrl json");return}r({kind:Xvr,ctrl:c})}else{o=!0,e(`unknown frame kind ${i}`);return}}}}
export{omn,Xvr,WAo,jAo,Aut,GAo,uY,Jvr};
