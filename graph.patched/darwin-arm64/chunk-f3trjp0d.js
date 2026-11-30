// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Qr}from"./chunk-bhankhfx.js";import{Ci}from"./chunk-56dj6qkp.js";import{jva,c5s}from"./chunk-y1h3qms1.js";import{i}from"./chunk-8k72f2yb.js";import{h7l}from"./chunk-2zpkqm46.js";import{R}from"./chunk-hb5923nq.js";async function oFs(r){let m=R([Qr(),Ci()]).filter((t)=>t!==null);for(let t of m)try{let o=await jva(r,t);if(o!==void 0){let e=await h7l(t,o.gitRoot,r);if(typeof e==="string")c5s(e,o.gitRoot,o.canonicalRoot)}}catch(o){i(o)}}
export{oFs};
