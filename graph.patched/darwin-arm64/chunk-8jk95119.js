// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Gs}from"./chunk-bhankhfx.js";import{m,a}from"./chunk-ggw9fgdz.js";import{hd}from"./chunk-1ap64ez1.js";import{$Re}from"./chunk-df63dxkv.js";import{U7s}from"./chunk-x5qepadj.js";var hbe="repo_rules_unread";function v_d(e,o){let t=$Re(e,o.meta);return t instanceof Promise?t.then((r)=>s(r,o)):s(t,o)}function s(e,o){if(e.refused!==void 0)return(e.refused.cause==="repo_rules_read_failed"?m:a)("mcp_serve_file_call",e.refused.cause),hbe;return e.repoRules===void 0?o.launchPermissionContext:n(o.launchPermissionContext,e.repoRules,o)}function n(e,o,{session:t}){let r=e??hd();return{...r,...U7s({alwaysDenyRules:{},alwaysAskRules:{}},r,Gs(t).originalCwd,o,"upload")}}
export{hbe,v_d};
