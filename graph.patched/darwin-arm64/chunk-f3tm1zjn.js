// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{he}from"./chunk-bvxf13mq.js";import{nn}from"./chunk-0m2ek6rp.js";import{Sm,tbn,Vfe}from"./chunk-scg7n2rz.js";function i(){return c(Vfe(tbn(),"globalConfig"),nn("userSettings")?Vfe(he("userSettings")?.env,"userSettings"):{},Vfe(he("flagSettings")?.env,"flagSettings"),Vfe(he("policySettings")?.env,"policySettings"))}function mZe(){return g(Sm(),i())}function g(s,n){let r=new Set(Object.keys(n).map((e)=>e.toUpperCase())),t={...s};for(let e of Object.keys(t))if(!(e in n)&&r.has(e.toUpperCase()))delete t[e];return Object.assign(t,n)}function c(...s){let n=new Map;for(let t of s)for(let[e,o]of Object.entries(t))n.set(e.toUpperCase(),{key:e,value:o});let r={};for(let{key:t,value:e}of n.values())r[t]=e;return r}
export{mZe};
