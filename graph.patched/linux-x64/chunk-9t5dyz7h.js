// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{lg,Ib,U2,_q,bM,Yp,Rw,Z_e,ep}from"./chunk-jaxrbt15.js";function Fue(t){return t.startsWith(`<${Yp}>`)||t.startsWith(`<${Rw}>`)||bJa(t)||t.startsWith(`<${U2}>`)||t.startsWith(`<${_q}>`)||t.startsWith(`<${bM}>`)||t.startsWith(`<${ep}>`)}function bJa(t){return t.startsWith(`<${Ib}>`)||t.startsWith(`<${lg}>`)}var r=[[`<${lg}>`,"record"],[`<${Yp}>`,"output"],[`<${Rw}>`,"output"],[`<${Z_e}>`,"caveat"]];function lrt(t){let n=t.message?.content,e=Array.isArray(n)?n.findLast((s)=>s?.type==="text")?.text:typeof n==="string"?n:void 0;if(typeof e!=="string")return;return r.find(([s])=>e.startsWith(s))?.[1]}function mZ(t){return lrt(t)!==void 0}function k2n(t){return Gdr(t)!==void 0}function Gdr(t){let n=t.message?.content,e=Array.isArray(n)?n.findLast((s)=>s?.type==="text")?.text:typeof n==="string"?n:void 0;if(typeof e!=="string")return;if(e.startsWith(`<${U2}>`))return"input";return e.startsWith(`<${_q}>`)||e.startsWith(`<${bM}>`)?"output":void 0}
export{Fue,bJa,lrt,mZ,k2n,Gdr};
