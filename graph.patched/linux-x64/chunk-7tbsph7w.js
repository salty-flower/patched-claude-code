// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-jrabtc4a.js";import{G}from"./chunk-8fptgj7w.js";class n{context=null;get(){return this.context}merge(e){this.context={...this.context,...e}}clear(){this.context=null}}var s=new G(()=>new n);function o(){return s.of(N().host)}function BZo(e){if(e===null){o().clear();return}o().merge(e)}function YUn(){return o().get()}function qLd(){return}function G1a(e){}function XUn(e){if(!o().get()?.permissionMode)return;BZo({currentPermissionMode:e})}
export{BZo,YUn,qLd,G1a,XUn};
