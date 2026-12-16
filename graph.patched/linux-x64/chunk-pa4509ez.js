// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Y}from"./chunk-dw4qt6hy.js";import{ol}from"./chunk-m7z4zq52.js";import{link as s,lstat as o}from"fs/promises";async function nQt(r,e,i=!1){let n;try{return await s(r,e),!0}catch(t){n=t}let a=await o(e).catch((t)=>{if(Y(t))return;throw t});if(a?.isFile()||i&&a!==void 0)return!1;if(i)throw n;return await ol(r,e),!0}
export{nQt};
