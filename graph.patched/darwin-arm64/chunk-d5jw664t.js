// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{i}from"./chunk-9yd6jbks.js";import{pPn}from"./chunk-872997pb.js";import{Wod,jod,qso,p7s,knn,yVr}from"./chunk-fqhfprbm.js";async function bVo(e,r,t){if(!e)return!1;let n=knn(e);if(n<=qso()*Wod)return!1;if(knn(typeof e==="string"?e:e.filter(p7s))>qso()*jod)return!0;try{return((t===void 0?null:await pPn(typeof e==="string"?[{role:"user",content:e}]:[{role:"user",content:e}],[],t,{credentials:r}))??n)>qso()}catch(o){return i(o),n>qso()}}async function bnn(e,r,t){if(!await bVo(e,r,t))return e;return await yVr(e)}
export{bVo,bnn};
