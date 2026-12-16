// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{J}from"./chunk-84rxvz0x.js";import{wd}from"./chunk-tagf28nt.js";import{QOe}from"./chunk-0tke9r7c.js";import{Ri}from"./chunk-bmac7bg5.js";import{uzt}from"./chunk-2qp0weq3.js";var zg=(o)=>o.name===QOe&&wd(o);var Qk=(o)=>{let e=o.startsWith("classic.")||o==="tool.describe"||o==="tool.call"||o==="tool.run"||o==="tool.check";return J().loadedModules.filter((t)=>!(e&&zg(t))&&!(o==="tool.check"&&t.name===uzt&&wd(t)))};var oK=(o,e=Qk("tool.call"))=>Ri("tool.call",{tool:o},e)||Ri("tool.run",{tool:o},e);var a="toolu_01AAAAAAAAAAAAAAAAAAAAAA",pRe=(o,e,t=a)=>Ri("tool.check",o,e)||Ri("tool.judge",{...o,tool_use_id:t},e.flatMap((r)=>[r.matcherFor("tool.judge")].flat(1/0).map((l)=>({...r,matcherFor:()=>l}))));
export{zg,Qk,oK,pRe};
