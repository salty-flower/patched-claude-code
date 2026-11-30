// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ws}from"./chunk-kpsx6rkm.js";import{m,l}from"./chunk-za45hsjw.js";import{md}from"./chunk-3t6577ew.js";import{TRe}from"./chunk-46snd79b.js";import{y9s}from"./chunk-vzy2eqke.js";var tbe="repo_rules_unread";function mhd(e,o){let t=TRe(e,o.meta);return t instanceof Promise?t.then((r)=>s(r,o)):s(t,o)}function s(e,o){if(e.refused!==void 0)return(e.refused.cause==="repo_rules_read_failed"?m:l)("mcp_serve_file_call",e.refused.cause),tbe;return e.repoRules===void 0?o.launchPermissionContext:n(o.launchPermissionContext,e.repoRules,o)}function n(e,o,{session:t}){let r=e??md();return{...r,...y9s({alwaysDenyRules:{},alwaysAskRules:{}},r,Ws(t).originalCwd,o,"upload")}}
export{tbe,mhd};
