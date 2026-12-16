// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{OMd,DMd}from"./chunk-79zq9ps3.js";import{IVe}from"./chunk-dxz06hz1.js";function Z7n({sessionId:s,getAccessToken:i,fetchSession:n,initial:e,createOrigin:a}){if(!IVe())return;let o=!1,r=(t)=>{if(!Array.isArray(t.tags))throw Error("the session came without a readable tag list");return OMd(t,o)};return DMd({...e&&{initial:e.then(r)},read:()=>n(s,{accessToken:i()}).then(r)})}
export{Z7n};
