// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{V}from"./chunk-8wjf2a0h.js";import{t,_,Z}from"./chunk-625sh1p3.js";import{hr}from"./chunk-dkwtmyqx.js";import{mkdir as g,readFile as v}from"fs/promises";import{dirname as P}from"path";function qct(e,f,c){let{defaultValue:s,mode:T,ensureDir:a=!1,indent:p,trailingNewline:w=!1}=c;function u(){return S(s)?s():s}async function m(){let n;try{n=await v(e,"utf8")}catch(i){if(V(i))return u();throw i}let r;try{r=Z(n)}catch(i){return t(`jsonStore: ${e} is not valid JSON: ${i}`,{level:"warn"}),u()}let o=f().safeParse(r);if(!o.success)return t(`jsonStore: ${e} failed schema validation: ${o.error.message}`,{level:"warn"}),u();return o.data}async function d(n){if(a!==!1)await g(P(e),{recursive:!0,mode:a===!0?void 0:a.mode});let r=_(n,null,p)+(w?`
`:"");await hr(e,r,T)}let l=Promise.resolve();function y(n){let r=l.then(async()=>{let o=n(await m());return await d(o),o});return l=r.then(()=>{return},()=>{return}),r}return{path(){return e},read:m,write:d,update:y}}function S(e){return typeof e==="function"}
export{qct};
