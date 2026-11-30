// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d}from"./chunk-kn4g4q73.js";import{OJn}from"./chunk-9xkwfv81.js";import{ZG,FWe}from"./chunk-ebhybt7t.js";import{tr}from"./chunk-xq602sdx.js";var bfi={};tr(bfi,{default:()=>bfi,endsInARowOf:()=>$ld,unsettledBy:()=>Eos,workerEndingOf:()=>Uld});function $ld(e){let n=Number(e);return Number.isSafeInteger(n)&&n>0?n:0}var Eos=(e)=>({reason:`Error: ${d(e)}`,kind:e instanceof OJn?"passing":"lasting"});var o=5,m=`It did not pass in ${o} tries`,p="it is held for good, or refused to this process",t="Start the daemon again once this is mended.",a=`${m}: ${p}. ${t}`;function Uld(e,n){let r=e.kind==="passing",s=r&&n+1<o,i=r?a:t;return s?{code:FWe,said:`${e.reason}
`}:{code:ZG,said:`${e.reason}
${i}
`}}export{$ld,Eos,Uld,bfi};
