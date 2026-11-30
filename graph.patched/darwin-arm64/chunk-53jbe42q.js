// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{JRl,nxl}from"./chunk-94fszm0s.js";import{e0e}from"./chunk-0b65mdg3.js";function hOn({sessionId:s,getAccessToken:i,fetchSession:n,initial:e,createOrigin:a}){if(!e0e())return;let o=!1,r=(t)=>{if(!Array.isArray(t.tags))throw Error("the session came without a readable tag list");return JRl(t,o)};return nxl({...e&&{initial:e.then(r)},read:()=>n(s,{accessToken:i()}).then(r)})}
export{hOn};
