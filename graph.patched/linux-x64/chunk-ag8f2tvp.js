// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-kpsx6rkm.js";import{j}from"./chunk-0e40zycy.js";class n{context=null;get(){return this.context}merge(e){this.context={...this.context,...e}}clear(){this.context=null}}var s=new j(()=>new n);function o(){return s.of(N().host)}function dOr(e){if(e===null){o().clear();return}o().merge(e)}function Cgn(){return o().get()}function NDl(){return}function t6i(e){}function Rgn(e){if(!o().get()?.permissionMode)return;dOr({currentPermissionMode:e})}
export{dOr,Cgn,NDl,t6i,Rgn};
