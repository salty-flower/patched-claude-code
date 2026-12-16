// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{J}from"./chunk-09r5vyfa.js";import{Sd}from"./chunk-ssj82m44.js";import{UOe}from"./chunk-e87mrgwm.js";import{Ai}from"./chunk-fmkx09tw.js";import{P2t}from"./chunk-tjapy2wg.js";var Wg=(o)=>o.name===UOe&&Sd(o);var Yk=(o)=>{let e=o.startsWith("classic.")||o==="tool.describe"||o==="tool.call"||o==="tool.run"||o==="tool.check";return J().loadedModules.filter((t)=>!(e&&Wg(t))&&!(o==="tool.check"&&t.name===P2t&&Sd(t)))};var K4=(o,e=Yk("tool.call"))=>Ai("tool.call",{tool:o},e)||Ai("tool.run",{tool:o},e);var a="toolu_01AAAAAAAAAAAAAAAAAAAAAA",eRe=(o,e,t=a)=>Ai("tool.check",o,e)||Ai("tool.judge",{...o,tool_use_id:t},e.flatMap((r)=>[r.matcherFor("tool.judge")].flat(1/0).map((l)=>({...r,matcherFor:()=>l}))));
export{Wg,Yk,K4,eRe};
