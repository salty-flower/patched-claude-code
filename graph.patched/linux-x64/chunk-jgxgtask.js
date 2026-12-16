// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-dw4qt6hy.js";import{aAo}from"./chunk-2219y4yh.js";import{e5,M9e}from"./chunk-hm9gs7j6.js";import{Os}from"./chunk-2h8j9ypx.js";var O3i={};Os(O3i,{default:()=>O3i,endsInARowOf:()=>Imc,unsettledBy:()=>EBs,workerEndingOf:()=>Mmc});function Imc(e){let n=Number(e);return Number.isSafeInteger(n)&&n>0?n:0}var EBs=(e)=>({reason:`Error: ${d(e)}`,kind:e instanceof aAo?"passing":"lasting"});var o=5,m=`It did not pass in ${o} tries`,p="it is held for good, or refused to this process",t="Start the daemon again once this is mended.",a=`${m}: ${p}. ${t}`;function Mmc(e,n){let r=e.kind==="passing",s=r&&n+1<o,i=r?a:t;return s?{code:M9e,said:`${e.reason}
`}:{code:e5,said:`${e.reason}
${i}
`}}export{Imc,EBs,Mmc,O3i};
