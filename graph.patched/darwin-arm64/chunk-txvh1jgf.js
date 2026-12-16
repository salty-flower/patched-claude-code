// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{l}from"./chunk-8b9dd5cn.js";import{NCs,U4n,Jsc}from"./chunk-07bvef7d.js";import{Aa}from"./chunk-0tke9r7c.js";var i={noted:new WeakMap};function unn(n){let e=[];for(let r of n){if(!Aa(r))continue;let{config:t}=r,o=t&&typeof t==="object"&&"url"in t&&typeof t.url==="string"?t.url:null;if(o!==null&&Jsc(o))s(t);if(o!==null&&U4n(o))e.push(r)}return e.length===1&&e[0]!==void 0?e[0]:null}function s(n){let e=NCs();if(i.noted.get(n)===e)return;i.noted.set(n,e),l("tengu_mcp_meta_name_hash_unfit",{lifted:e})}
export{unn};
