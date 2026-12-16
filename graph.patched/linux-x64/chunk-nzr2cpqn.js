// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import"./chunk-1xhcffad.js";import{qco}from"./chunk-a6n77nnc.js";import{p_,Ve}from"./chunk-x9zs68cm.js";import{b}from"./chunk-rrfbwyvc.js";var f=8,m=qco();function p(r,n){if(!b(r)||n.size===0)return r;let{type:i,props:t,children:o}=r,{source:u,ir:a,...c}=b(t)?t:{};if(i==="Svg"&&typeof u==="string"){let e=Ve(u);return n.delete(e)?{...r,props:{sourceHash:e,...c}}:r}let s=i==="Shader"&&b(a)?m(a):void 0;return{...r,...s!==void 0&&n.delete(s)&&{props:{irHash:s,...c}},...Array.isArray(o)&&{children:o.map((e)=>p(e,n))}}}function A(r,n){return Array.isArray(n)&&n.length<=f&&n.every((t)=>typeof t==="string"&&p_.test(t))?p(r,new Set(n)):r}export{A as withHeldParts};
