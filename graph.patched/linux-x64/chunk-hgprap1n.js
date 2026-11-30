// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{T2i,lxr}from"./chunk-y9x77s0q.js";var o="anthropic/shellDirectory",x4r="anthropic/shellDirectoryHeld",MOa="anthropic/shellDirectoryMayBeMade",DOa="anthropic/cardDirectory",LOa="anthropic/shellDirectoryMadeAgain";function P4r(e,t){return{...e,_meta:{...e._meta,[o]:t}}}function O4r(e,t){return t.length<=T2i&&!/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(t)&&t.startsWith(`${e}/`)&&t!==`${e}/.`&&lxr(e,t.slice(e.length+1))!==void 0}
export{x4r,MOa,DOa,LOa,P4r,O4r};
