// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ai}from"./chunk-fq96j556.js";import{m,a}from"./chunk-g34f0fj3.js";import{dd}from"./chunk-kncwt8ak.js";import{L$e}from"./chunk-azjytgyr.js";import{NGi}from"./chunk-sv4k5kxg.js";var Ppe="repo_rules_unread";function W2i(e,o){let t=L$e(e,o.meta);return t instanceof Promise?t.then((r)=>s(r,o)):s(t,o)}function s(e,o){if(e.refused!==void 0)return(e.refused.cause==="repo_rules_read_failed"?m:a)("mcp_serve_file_call",e.refused.cause),Ppe;return e.repoRules===void 0?o.launchPermissionContext:n(o.launchPermissionContext,e.repoRules,o)}function n(e,o,{session:t}){let r=e??dd();return{...r,...NGi({alwaysDenyRules:{},alwaysAskRules:{}},r,Ai(t).originalCwd,o,"upload")}}
export{Ppe,W2i};
