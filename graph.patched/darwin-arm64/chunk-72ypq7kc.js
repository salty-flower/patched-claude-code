// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{E2o}from"./chunk-x5ywkjew.js";import{HNd}from"./chunk-1fnpmtw2.js";var o="anthropic/shellDirectory",STr="anthropic/shellDirectoryHeld",EOl="anthropic/shellDirectoryRewind",COl="anthropic/shellDirectoryMayBeMade",TOl="anthropic/cardDirectory",vOl="anthropic/shellDirectoryMadeAgain";function wTr(e,t){return{...e,_meta:{...e._meta,[o]:t}}}function bTr(e,t){return t.length<=HNd&&!/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(t)&&t.startsWith(`${e}/`)&&t!==`${e}/.`&&E2o(e,t.slice(e.length+1))!==void 0}
export{STr,EOl,COl,TOl,vOl,wTr,bTr};
