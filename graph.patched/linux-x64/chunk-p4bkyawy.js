// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{dt}from"./chunk-jrabtc4a.js";import{rr}from"./chunk-w5d4dy3e.js";import{i_}from"./chunk-bgw697m3.js";import{D,q}from"./chunk-bg0pb9w3.js";q();function vTr(e){let t=rr();D(()=>{let s=e?.[0]?.uuid;if(e===void 0||s===void 0)return;let r=t.subscribe(()=>{let o=t.getState().transcripts[dt()]?.messages;if(o!==void 0&&!o.some((i)=>i.uuid===s))e.splice(0),r()});return r},[e,t])}q();function TTr(){let e=rr(),t=i_();D(()=>{return},[e,t])}
export{vTr,TTr};
