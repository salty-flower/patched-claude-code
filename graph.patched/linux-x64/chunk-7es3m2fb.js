// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{l}from"./chunk-xct2rwx3.js";import{ovs,e4n,Jnc}from"./chunk-39pxrm5r.js";import{ka}from"./chunk-e87mrgwm.js";var i={noted:new WeakMap};function jtn(n){let e=[];for(let r of n){if(!ka(r))continue;let{config:t}=r,o=t&&typeof t==="object"&&"url"in t&&typeof t.url==="string"?t.url:null;if(o!==null&&Jnc(o))s(t);if(o!==null&&e4n(o))e.push(r)}return e.length===1&&e[0]!==void 0?e[0]:null}function s(n){let e=ovs();if(i.noted.get(n)===e)return;i.noted.set(n,e),l("tengu_mcp_meta_name_hash_unfit",{lifted:e})}
export{jtn};
