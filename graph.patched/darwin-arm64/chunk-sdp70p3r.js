// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-fq96j556.js";import{j}from"./chunk-q3r3pmdc.js";class n{context=null;get(){return this.context}merge(e){this.context={...this.context,...e}}clear(){this.context=null}}var s=new j(()=>new n);function o(){return s.of(N().host)}function ytr(e){if(e===null){o().clear();return}o().merge(e)}function tBn(){return o().get()}function _Fd(){return}function sGa(e){}function nBn(e){if(!o().get()?.permissionMode)return;ytr({currentPermissionMode:e})}
export{ytr,tBn,_Fd,sGa,nBn};
