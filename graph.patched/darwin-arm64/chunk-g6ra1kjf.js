// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{X}from"./chunk-gxs6n6hw.js";import{t,_,ee}from"./chunk-nr4akrds.js";import{mo}from"./chunk-tbw5c8kf.js";import{mkdir as g,readFile as v}from"fs/promises";import{dirname as P}from"path";function mHt(e,f,c){let{defaultValue:s,mode:T,ensureDir:a=!1,indent:p,trailingNewline:w=!1}=c;function u(){return S(s)?s():s}async function m(){let n;try{n=await v(e,"utf8")}catch(i){if(X(i))return u();throw i}let r;try{r=ee(n)}catch(i){return t(`jsonStore: ${e} is not valid JSON: ${i}`,{level:"warn"}),u()}let o=f().safeParse(r);if(!o.success)return t(`jsonStore: ${e} failed schema validation: ${o.error.message}`,{level:"warn"}),u();return o.data}async function d(n){if(a!==!1)await g(P(e),{recursive:!0,mode:a===!0?void 0:a.mode});let r=_(n,null,p)+(w?`
`:"");await mo(e,r,T)}let l=Promise.resolve();function y(n){let r=l.then(async()=>{let o=n(await m());return await d(o),o});return l=r.then(()=>{return},()=>{return}),r}return{path(){return e},read:m,write:d,update:y}}function S(e){return typeof e==="function"}
export{mHt};
