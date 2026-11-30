// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Rp,vS,B7,H4,OD,pp,BS,sle,Hu}from"./chunk-vmea3pdz.js";function Fne(t){return t.startsWith(`<${pp}>`)||t.startsWith(`<${BS}>`)||r(t)||t.startsWith(`<${B7}>`)||t.startsWith(`<${H4}>`)||t.startsWith(`<${OD}>`)||t.startsWith(`<${Hu}>`)}function r(t){return t.startsWith(`<${vS}>`)||t.startsWith(`<${Rp}>`)}var o=[[`<${Rp}>`,"record"],[`<${pp}>`,"output"],[`<${BS}>`,"output"],[`<${sle}>`,"caveat"]];function eht(t){let n=t.message?.content,e=Array.isArray(n)?n.findLast((s)=>s?.type==="text")?.text:typeof n==="string"?n:void 0;if(typeof e!=="string")return;return o.find(([s])=>e.startsWith(s))?.[1]}function W1e(t){return eht(t)!==void 0}function mbn(t){return QNo(t)!==void 0}function QNo(t){let n=t.message?.content,e=Array.isArray(n)?n.findLast((s)=>s?.type==="text")?.text:typeof n==="string"?n:void 0;if(typeof e!=="string")return;if(e.startsWith(`<${B7}>`))return"input";return e.startsWith(`<${H4}>`)||e.startsWith(`<${OD}>`)?"output":void 0}
export{Fne,eht,W1e,mbn,QNo};
