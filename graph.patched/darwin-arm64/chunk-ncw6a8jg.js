// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{K}from"./chunk-kn4g4q73.js";import{ma}from"./chunk-fvmpg7f4.js";import{link as s,lstat as o}from"fs/promises";async function mWt(r,e,i=!1){let n;try{return await s(r,e),!0}catch(t){n=t}let a=await o(e).catch((t)=>{if(K(t))return;throw t});if(a?.isFile()||i&&a!==void 0)return!1;if(i)throw n;return await ma(r,e),!0}
export{mWt};
