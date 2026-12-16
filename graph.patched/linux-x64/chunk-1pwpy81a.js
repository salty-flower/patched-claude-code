// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{am,$p}from"./chunk-y32mf5k1.js";import{WA}from"./chunk-x5ejejpp.js";function rAe(e,t){let n=e.trimStart();return WA(n)!=="prompt"||n.startsWith("/")||t?.tempo==="blocked"&&(t.block?.questions.length??0)>0}function FQt(e){return e.queuedPrompt!==void 0&&rAe(e.queuedPrompt,null)?void 0:e.queuedPrompt}function F7i(e,t){return e===t||e.endsWith(`

${t}`)}async function sAe(e,t,n,o,u){if(rAe(n,null))return!1;let r=u?FQt(t):void 0;return am(e,{...t,queuedPrompt:!r?n:F7i(r,n)?r:`${r}

${n}`,updatedAt:new Date().toISOString()},o).then(()=>!0,(i)=>($p(i),!1))}
export{rAe,FQt,F7i,sAe};
