// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Cp,ES,O7,C6,xL,up,US,Vae,Mu}from"./chunk-dak9ecaw.js";function Tne(t){return t.startsWith(`<${up}>`)||t.startsWith(`<${US}>`)||r(t)||t.startsWith(`<${O7}>`)||t.startsWith(`<${C6}>`)||t.startsWith(`<${xL}>`)||t.startsWith(`<${Mu}>`)}function r(t){return t.startsWith(`<${ES}>`)||t.startsWith(`<${Cp}>`)}var o=[[`<${Cp}>`,"record"],[`<${up}>`,"output"],[`<${US}>`,"output"],[`<${Vae}>`,"caveat"]];function Hmt(t){let n=t.message?.content,e=Array.isArray(n)?n.findLast((s)=>s?.type==="text")?.text:typeof n==="string"?n:void 0;if(typeof e!=="string")return;return o.find(([s])=>e.startsWith(s))?.[1]}function xBe(t){return Hmt(t)!==void 0}function Uwn(t){return oNr(t)!==void 0}function oNr(t){let n=t.message?.content,e=Array.isArray(n)?n.findLast((s)=>s?.type==="text")?.text:typeof n==="string"?n:void 0;if(typeof e!=="string")return;if(e.startsWith(`<${O7}>`))return"input";return e.startsWith(`<${C6}>`)||e.startsWith(`<${xL}>`)?"output":void 0}
export{Tne,Hmt,xBe,Uwn,oNr};
