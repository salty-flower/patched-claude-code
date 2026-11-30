// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-bhankhfx.js";import{W}from"./chunk-acvdgrxm.js";class n{context=null;get(){return this.context}merge(e){this.context={...this.context,...e}}clear(){this.context=null}}var s=new W(()=>new n);function o(){return s.of(N().host)}function aIo(e){if(e===null){o().clear();return}o().merge(e)}function o_n(){return o().get()}function QLl(){return}function J3i(e){}function r_n(e){if(!o().get()?.permissionMode)return;aIo({currentPermissionMode:e})}
export{aIo,o_n,QLl,J3i,r_n};
