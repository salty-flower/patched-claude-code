// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-gxs6n6hw.js";import{dvo}from"./chunk-g93w2m2g.js";import{aq,z7e}from"./chunk-v6c6hk4y.js";import{Ps}from"./chunk-mzagynaj.js";var nma={};Ps(nma,{default:()=>nma,endsInARowOf:()=>PSc,unsettledBy:()=>L9s,workerEndingOf:()=>LSc});function PSc(e){let n=Number(e);return Number.isSafeInteger(n)&&n>0?n:0}var L9s=(e)=>({reason:`Error: ${d(e)}`,kind:e instanceof dvo?"passing":"lasting"});var o=5,m=`It did not pass in ${o} tries`,p="it is held for good, or refused to this process",t="Start the daemon again once this is mended.",a=`${m}: ${p}. ${t}`;function LSc(e,n){let r=e.kind==="passing",s=r&&n+1<o,i=r?a:t;return s?{code:z7e,said:`${e.reason}
`}:{code:aq,said:`${e.reason}
${i}
`}}export{PSc,L9s,LSc,nma};
