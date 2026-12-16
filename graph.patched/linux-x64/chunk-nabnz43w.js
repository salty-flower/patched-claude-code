// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{bi}from"./chunk-jrabtc4a.js";import{m,a}from"./chunk-dwtesng1.js";import{dd}from"./chunk-6q7q1ef8.js";import{SUe}from"./chunk-8yqys757.js";import{JWi}from"./chunk-49p398dh.js";var vpe="repo_rules_unread";function Yji(e,o){let t=SUe(e,o.meta);return t instanceof Promise?t.then((r)=>s(r,o)):s(t,o)}function s(e,o){if(e.refused!==void 0)return(e.refused.cause==="repo_rules_read_failed"?m:a)("mcp_serve_file_call",e.refused.cause),vpe;return e.repoRules===void 0?o.launchPermissionContext:n(o.launchPermissionContext,e.repoRules,o)}function n(e,o,{session:t}){let r=e??dd();return{...r,...JWi({alwaysDenyRules:{},alwaysAskRules:{}},r,bi(t).originalCwd,o,"upload")}}
export{vpe,Yji};
