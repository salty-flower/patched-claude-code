// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{l}from"./chunk-twrxk7nz.js";import{kGr,vGr,oQl}from"./chunk-xvvmaj66.js";import{pa}from"./chunk-zap51za2.js";import{le}from"./chunk-eektcnv0.js";var i=le({noted:new WeakMap},(t)=>{t.noted=new WeakMap});function NWt(t){let e=[];for(let r of t){if(!pa(r))continue;let{config:n}=r,o=n&&typeof n==="object"&&"url"in n&&typeof n.url==="string"?n.url:null;if(o!==null&&oQl(o))s(n);if(o!==null&&vGr(o))e.push(r)}return e.length===1&&e[0]!==void 0?e[0]:null}function s(t){let e=kGr();if(i.noted.get(t)===e)return;i.noted.set(t,e),l("tengu_mcp_meta_name_hash_unfit",{lifted:e})}
export{NWt};
