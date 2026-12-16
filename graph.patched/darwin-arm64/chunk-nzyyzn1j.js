// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{dg,Lb,V6,v3,EP,Xp,Iw,lye,np}from"./chunk-4crffn9k.js";function Que(t){return t.startsWith(`<${Xp}>`)||t.startsWith(`<${Iw}>`)||zel(t)||t.startsWith(`<${V6}>`)||t.startsWith(`<${v3}>`)||t.startsWith(`<${EP}>`)||t.startsWith(`<${np}>`)}function zel(t){return t.startsWith(`<${Lb}>`)||t.startsWith(`<${dg}>`)}var r=[[`<${dg}>`,"record"],[`<${Xp}>`,"output"],[`<${Iw}>`,"output"],[`<${lye}>`,"caveat"]];function Art(t){let n=t.message?.content,e=Array.isArray(n)?n.findLast((s)=>s?.type==="text")?.text:typeof n==="string"?n:void 0;if(typeof e!=="string")return;return r.find(([s])=>e.startsWith(s))?.[1]}function EZ(t){return Art(t)!==void 0}function vzn(t){return Iur(t)!==void 0}function Iur(t){let n=t.message?.content,e=Array.isArray(n)?n.findLast((s)=>s?.type==="text")?.text:typeof n==="string"?n:void 0;if(typeof e!=="string")return;if(e.startsWith(`<${V6}>`))return"input";return e.startsWith(`<${v3}>`)||e.startsWith(`<${EP}>`)?"output":void 0}
export{Que,zel,Art,EZ,vzn,Iur};
