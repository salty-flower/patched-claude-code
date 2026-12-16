// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{i}from"./chunk-j9mjsar2.js";import{_In}from"./chunk-e7v5b1rc.js";import{Ied,Med,Vro,b3s,Jtn,X2r}from"./chunk-8drcr9e6.js";async function yKo(e,r,t){if(!e)return!1;let n=Jtn(e);if(n<=Vro()*Ied)return!1;if(Jtn(typeof e==="string"?e:e.filter(b3s))>Vro()*Med)return!0;try{return((t===void 0?null:await _In(typeof e==="string"?[{role:"user",content:e}]:[{role:"user",content:e}],[],t,{credentials:r}))??n)>Vro()}catch(o){return i(o),n>Vro()}}async function Xtn(e,r,t){if(!await yKo(e,r,t))return e;return await X2r(e)}
export{yKo,Xtn};
