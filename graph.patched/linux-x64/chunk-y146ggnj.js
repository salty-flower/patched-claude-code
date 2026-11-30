// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{FAl,WAl}from"./chunk-dkm07nzt.js";import{G0e}from"./chunk-gfwz0gbq.js";function Bxn({sessionId:s,getAccessToken:i,fetchSession:n,initial:e,createOrigin:a}){if(!G0e())return;let o=!1,r=(t)=>{if(!Array.isArray(t.tags))throw Error("the session came without a readable tag list");return FAl(t,o)};return WAl({...e&&{initial:e.then(r)},read:()=>n(s,{accessToken:i()}).then(r)})}
export{Bxn};
