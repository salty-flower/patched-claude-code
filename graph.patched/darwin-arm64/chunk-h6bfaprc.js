// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{jO}from"./chunk-987z0n3a.js";function t(){let r;return{set:(e)=>{r=e},current:()=>r}}var $mi=t();var hdn=$mi.current;var p=new Map([["cc-plugin-easel@builtin","5b32e978-96ac-4246-9516-bacde0aa0030"],["cc-plugin-plugin-authoring@builtin","4da33628-d6e9-418b-ad07-91dbd8026ab9"]]);function Uxt(r){return r.type==="http"&&hdn()?.serves?.(r.url)?new URL(r.url).pathname.split("/")[1]:void 0}function nDd(r){let e=jO(r)?.pluginStorageId;return p.get(e)}
export{$mi,hdn,Uxt,nDd};
