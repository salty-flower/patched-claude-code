// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{lm,$p}from"./chunk-106fc3jm.js";import{zT}from"./chunk-6fnnpapk.js";function _Te(e,t){let n=e.trimStart();return zT(n)!=="prompt"||n.startsWith("/")||t?.tempo==="blocked"&&(t.block?.questions.length??0)>0}function hZt(e){return e.queuedPrompt!==void 0&&_Te(e.queuedPrompt,null)?void 0:e.queuedPrompt}function GJi(e,t){return e===t||e.endsWith(`

${t}`)}async function yTe(e,t,n,o,u){if(_Te(n,null))return!1;let r=u?hZt(t):void 0;return lm(e,{...t,queuedPrompt:!r?n:GJi(r,n)?r:`${r}

${n}`,updatedAt:new Date().toISOString()},o).then(()=>!0,(i)=>($p(i),!1))}
export{_Te,hZt,GJi,yTe};
