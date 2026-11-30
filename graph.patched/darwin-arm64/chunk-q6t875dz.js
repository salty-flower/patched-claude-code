// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import"./chunk-emgj43zb.js";import{Ojn}from"./chunk-cewwzzj4.js";import{Mf,Xe}from"./chunk-e6gbvc1z.js";import{E}from"./chunk-vp0h7dqq.js";var f=8,m=Ojn();function p(r,n){if(!E(r)||n.size===0)return r;let{type:i,props:t,children:o}=r,{source:u,ir:a,...c}=E(t)?t:{};if(i==="Svg"&&typeof u==="string"){let e=Xe(u);return n.delete(e)?{...r,props:{sourceHash:e,...c}}:r}let s=i==="Shader"&&E(a)?m(a):void 0;return{...r,...s!==void 0&&n.delete(s)&&{props:{irHash:s,...c}},...Array.isArray(o)&&{children:o.map((e)=>p(e,n))}}}function A(r,n){return Array.isArray(n)&&n.length<=f&&n.every((t)=>typeof t==="string"&&Mf.test(t))?p(r,new Set(n)):r}export{A as withHeldParts};
