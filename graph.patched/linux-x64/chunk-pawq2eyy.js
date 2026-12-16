// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Tt}from"./chunk-2h8j9ypx.js";function OIi(n,e,i){return typeof n==="object"&&n!==null&&"$schemaVersion"in n&&n.$schemaVersion===i&&"deploymentOrganizationUuid"in n&&n.deploymentOrganizationUuid===e}async function Bil(n,e){let{CLAUDE_CODE_SERVED_SCHEMA_VERSION:i}=await import("./chunk-wahhjsfw.js").then((m)=>Tt(m.default,1));if(!OIi(n,e,i))return;return"claudeCode"in n&&typeof n.claudeCode==="object"&&n.claudeCode!==null&&"signInEnabled"in n.claudeCode&&n.claudeCode.signInEnabled===!0}
export{OIi,Bil};
