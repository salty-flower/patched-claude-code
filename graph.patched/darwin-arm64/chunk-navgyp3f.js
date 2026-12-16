// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_,ee}from"./chunk-nr4akrds.js";var h1n=0,Lns=1,ZJo=262144,n=5,eQo=1048576,txt=1e4;function tQo(r){let e=typeof r==="string"?Buffer.from(r,"utf8"):r,t=Buffer.allocUnsafe(n+e.length);return t.writeUInt32BE(e.length,0),t.writeUInt8(h1n,4),e.copy(t,n),t}function Kte(r){let e=Buffer.from(_(r),"utf8"),t=Buffer.allocUnsafe(n+e.length);return t.writeUInt32BE(e.length,0),t.writeUInt8(Lns,4),e.copy(t,n),t}function Mns(r,e){let t=Buffer.alloc(0),o=!1;return(l)=>{if(o)return;t=t.length===0?l:Buffer.concat([t,l]);while(t.length>=n){let f=t.readUInt32BE(0);if(f>eQo){o=!0,e(`frame too large (${f} > ${eQo})`);return}let u=n+f;if(t.length<u)return;let i=t.readUInt8(4),s=t.subarray(n,u);if(t=t.subarray(u),i===h1n)r({kind:h1n,payload:Buffer.from(s)});else if(i===Lns){let c;try{c=ee(s.toString("utf8"))}catch{o=!0,e("bad ctrl json");return}r({kind:Lns,ctrl:c})}else{o=!0,e(`unknown frame kind ${i}`);return}}}}
export{h1n,Lns,ZJo,eQo,txt,tQo,Kte,Mns};
