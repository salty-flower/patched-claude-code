// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{$Od,GOd}from"./chunk-gw71f9gr.js";import{wVe}from"./chunk-g4v21a2p.js";function u9n({sessionId:s,getAccessToken:i,fetchSession:n,initial:e,createOrigin:a}){if(!wVe())return;let o=!1,r=(t)=>{if(!Array.isArray(t.tags))throw Error("the session came without a readable tag list");return $Od(t,o)};return GOd({...e&&{initial:e.then(r)},read:()=>n(s,{accessToken:i()}).then(r)})}
export{u9n};
