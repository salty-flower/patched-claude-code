// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d}from"./chunk-8wjf2a0h.js";import{GXn}from"./chunk-52frns7x.js";import{zz,Aje}from"./chunk-qmhw1fjv.js";import{eo}from"./chunk-5wansapc.js";var hri={};eo(hri,{default:()=>hri,endsInARowOf:()=>$sd,unsettledBy:()=>qXo,workerEndingOf:()=>Usd});function $sd(e){let n=Number(e);return Number.isSafeInteger(n)&&n>0?n:0}var qXo=(e)=>({reason:`Error: ${d(e)}`,kind:e instanceof GXn?"passing":"lasting"});var o=5,m=`It did not pass in ${o} tries`,p="it is held for good, or refused to this process",t="Start the daemon again once this is mended.",a=`${m}: ${p}. ${t}`;function Usd(e,n){let r=e.kind==="passing",s=r&&n+1<o,i=r?a:t;return s?{code:Aje,said:`${e.reason}
`}:{code:zz,said:`${e.reason}
${i}
`}}export{$sd,qXo,Usd,hri};
