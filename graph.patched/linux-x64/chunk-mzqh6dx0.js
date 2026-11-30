// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{me}from"./chunk-xygbzv11.js";import{nn}from"./chunk-h1d9cca0.js";import{Sm,Cwn,Pfe}from"./chunk-ha1ca2x9.js";function i(){return c(Pfe(Cwn(),"globalConfig"),nn("userSettings")?Pfe(me("userSettings")?.env,"userSettings"):{},Pfe(me("flagSettings")?.env,"flagSettings"),Pfe(me("policySettings")?.env,"policySettings"))}function ZQe(){return g(Sm(),i())}function g(s,n){let r=new Set(Object.keys(n).map((e)=>e.toUpperCase())),t={...s};for(let e of Object.keys(t))if(!(e in n)&&r.has(e.toUpperCase()))delete t[e];return Object.assign(t,n)}function c(...s){let n=new Map;for(let t of s)for(let[e,o]of Object.entries(t))n.set(e.toUpperCase(),{key:e,value:o});let r={};for(let{key:t,value:e}of n.values())r[t]=e;return r}
export{ZQe};
