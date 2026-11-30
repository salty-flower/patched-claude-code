// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ei}from"./chunk-h94tqtxk.js";import{Kj,Zc}from"./chunk-kg1zgs1k.js";import{WJa}from"./chunk-x5dczw0k.js";async function Eor(s,i){using a=new DisposableStack;let t=new Map;for(let e of i){if(e.type!=="http"&&e.type!=="sse")continue;let r=Zc(s,e);if(!t.has(r))t.set(r,e),a.use(WJa(r))}if(await Kj()===ei)return{cleared:!1,reason:"credential_store_failed"};let c=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-yy3wx3q7.js").mcpAuthModule(),o={cleared:!0};for(let e of t.values()){let r=await c.revokeServerTokens(s,e);if(!r.cleared&&(o.cleared||r.reason==="credential_store_failed"))o=r}if(!o.cleared&&o.reason==="credential_store_failed")return o;let n=await Kj();if(n===ei||[...t.keys()].some((e)=>!!n?.mcpOAuth?.[e]))return{cleared:!1,reason:"credential_store_failed"};return o}
export{Eor};
