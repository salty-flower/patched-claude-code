// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{sp,Yu}from"./chunk-nqjwzxrr.js";import{IE}from"./chunk-mtbedh8k.js";function ihe(e,t){let n=e.trimStart();return IE(n)!=="prompt"||n.startsWith("/")||t?.tempo==="blocked"&&(t.block?.questions.length??0)>0}function Fnn(e){return e.queuedPrompt!==void 0&&ihe(e.queuedPrompt,null)?void 0:e.queuedPrompt}function usi(e,t){return e===t||e.endsWith(`

${t}`)}async function Hbe(e,t,n,o,u){if(ihe(n,null))return!1;let r=u?Fnn(t):void 0;return sp(e,{...t,queuedPrompt:!r?n:usi(r,n)?r:`${r}

${n}`,updatedAt:new Date().toISOString()},o).then(()=>!0,(i)=>(Yu(i),!1))}
export{ihe,Fnn,usi,Hbe};
