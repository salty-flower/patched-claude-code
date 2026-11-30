// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ap,Ju}from"./chunk-asy4ynqg.js";import{ME}from"./chunk-bvwbyb2w.js";function whe(e,t){let n=e.trimStart();return ME(n)!=="prompt"||n.startsWith("/")||t?.tempo==="blocked"&&(t.block?.questions.length??0)>0}function aon(e){return e.queuedPrompt!==void 0&&whe(e.queuedPrompt,null)?void 0:e.queuedPrompt}function Nii(e,t){return e===t||e.endsWith(`

${t}`)}async function Xbe(e,t,n,o,u){if(whe(n,null))return!1;let r=u?aon(t):void 0;return ap(e,{...t,queuedPrompt:!r?n:Nii(r,n)?r:`${r}

${n}`,updatedAt:new Date().toISOString()},o).then(()=>!0,(i)=>(Ju(i),!1))}
export{whe,aon,Nii,Xbe};
