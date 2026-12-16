// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{L_,vn}from"./chunk-v1kyay09.js";import{zbt}from"./chunk-e736sts6.js";import{b}from"./chunk-rrfbwyvc.js";function V(t,{safe:n}){try{let{value:e,source:r}=vn(t,n),o=!L_();return zbt({value:e,source:r,defaultHost:o},n)}catch{return n}}function hZ(t,{safe:n,others:e}){try{let{value:r,source:o}=vn(t,n),u=e.find((i)=>i===r);return u!==void 0&&o==="payload"&&!L_()?u:n}catch{return n}}function fYd(t,n){try{let{value:e,source:r}=vn(t,void 0);return b(e)&&Object.hasOwn(e,n)&&r==="payload"&&!L_()?e[n]:void 0}catch{return}}
export{V,hZ,fYd};
