// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{$O}from"./chunk-gry8gx7z.js";function t(){let r;return{set:(e)=>{r=e},current:()=>r}}var Gfi=t();var Iln=Gfi.current;var p=new Map([["cc-plugin-easel@builtin","5b32e978-96ac-4246-9516-bacde0aa0030"],["cc-plugin-plugin-authoring@builtin","4da33628-d6e9-418b-ad07-91dbd8026ab9"]]);function uPt(r){return r.type==="http"&&Iln()?.serves?.(r.url)?new URL(r.url).pathname.split("/")[1]:void 0}function uMd(r){let e=$O(r)?.pluginStorageId;return p.get(e)}
export{Gfi,Iln,uPt,uMd};
