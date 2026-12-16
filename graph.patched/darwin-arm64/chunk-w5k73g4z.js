// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{fe}from"./chunk-whq6dad7.js";import{Yt}from"./chunk-h9ph5vmq.js";import{Ru,iLt,dAe}from"./chunk-p4p8n36z.js";function i(){return c(dAe(iLt(),"globalConfig"),Yt("userSettings")?dAe(fe("userSettings")?.env,"userSettings"):{},dAe(fe("flagSettings")?.env,"flagSettings"),dAe(fe("policySettings")?.env,"policySettings"))}function Ztt(){return g(Ru(),i())}function g(s,n){let r=new Set(Object.keys(n).map((e)=>e.toUpperCase())),t={...s};for(let e of Object.keys(t))if(!(e in n)&&r.has(e.toUpperCase()))delete t[e];return Object.assign(t,n)}function c(...s){let n=new Map;for(let t of s)for(let[e,o]of Object.entries(t))n.set(e.toUpperCase(),{key:e,value:o});let r={};for(let{key:t,value:e}of n.values())r[t]=e;return r}
export{Ztt};
