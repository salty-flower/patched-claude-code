// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{u_,An}from"./chunk-zcwbv349.js";import{ukt}from"./chunk-tts6s5nm.js";import{b}from"./chunk-qyjf3j8y.js";function K(t,{safe:n}){try{let{value:e,source:r}=An(t,n),o=!u_();return ukt({value:e,source:r,defaultHost:o},n)}catch{return n}}function CZ(t,{safe:n,others:e}){try{let{value:r,source:o}=An(t,n),u=e.find((i)=>i===r);return u!==void 0&&o==="payload"&&!u_()?u:n}catch{return n}}function kYd(t,n){try{let{value:e,source:r}=An(t,void 0);return b(e)&&Object.hasOwn(e,n)&&r==="payload"&&!u_()?e[n]:void 0}catch{return}}
export{K,CZ,kYd};
