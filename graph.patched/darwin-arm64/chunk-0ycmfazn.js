// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{dt}from"./chunk-fq96j556.js";import{rr}from"./chunk-mkx8sqzs.js";import{l_}from"./chunk-gt01ygfb.js";import{L,q}from"./chunk-1h3emvay.js";q();function NTr(e){let t=rr();L(()=>{let s=e?.[0]?.uuid;if(e===void 0||s===void 0)return;let r=t.subscribe(()=>{let o=t.getState().transcripts[dt()]?.messages;if(o!==void 0&&!o.some((i)=>i.uuid===s))e.splice(0),r()});return r},[e,t])}q();function FTr(){let e=rr(),t=l_();L(()=>{return},[e,t])}
export{NTr,FTr};
